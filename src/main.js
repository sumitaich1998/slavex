// =============================================================================
// main.js  —  entry point. Wires the whole end-to-end pipeline together:
//   voice/text  ->  POST /api/command  ->  brain (cursor-agent)  ->  Action
//               ->  PoseEngine.apply   ->  CharacterManager moves in the scene.
// =============================================================================

import * as THREE from 'three';
import { SceneManager } from './scene/SceneManager.js';
import { Apartment } from './scene/Apartment.js';
import { CharacterManager } from './character/CharacterManager.js';
import { PoseEngine } from './character/PoseEngine.js';
import { Voice } from './voice/Voice.js';
import { Hud } from './ui/Hud.js';
import * as rig from './character/rig.js';
import { API_BASE, COMMAND_TIMEOUT_MS } from './config.js';

const BODY_KEY = 'slavex.body';
const DEFAULT_BODY = 'mannequin';

// --- man state memory (persisted) --------------------------------------------
// One blob holds the whole "where we left off": the body's pose + root + posture
// (via PoseEngine.serialize), the active body, and a rolling history of recent
// commands. Persisted (debounced) on each applied action and restored on load so
// a refresh resumes exactly where it was. Bumped if the blob shape ever changes.
const STATE_KEY = 'slavex.state';
const STATE_VERSION = 1;
const HISTORY_MAX = 6; // rolling memory of the last N commands (text + result)

// Rolling memory of the most recent commands (text + a short result), sent to the
// brain each turn so "do that again" / "undo" / "the other one" have context.
let commandHistory = [];

// --- scene / world -----------------------------------------------------------
const canvas =
  document.getElementById('app') || document.body.appendChild(document.createElement('canvas'));
canvas.id = 'app';

const scene = new SceneManager(canvas);

const apartment = new Apartment();
scene.add(apartment.object3D);

// CharacterManager owns one or more swappable bodies (mannequin / human) behind a
// single Object3D. PoseEngine drives it exactly like the old single Character.
const characterManager = new CharacterManager();
scene.add(characterManager.object3D);

// Drive the engine with the apartment's RUNTIME collider set (furniture footprints
// measured off the actual meshes + LAYOUT-derived walls) so collision matches what
// is drawn — and the per-frame constraint blocks ALL motion sources, not just walks.
// `surfaces` are the measured occupiable tops (stand/sit/lie) so the engine can
// GROUND postures on them (e.g. stand on the table) and report them to the brain.
const poseEngine = new PoseEngine(characterManager, apartment.locations, {
  colliders: apartment.colliders,
  bounds: apartment.walkableBounds,
  surfaces: apartment.surfaces,
});

// Resume where we left off: restore the saved pose + root + history BEFORE the
// render loop starts so the very first frame draws the persisted state (no flash
// of the default rest pose). Corrupt/missing storage falls back to the defaults.
restoreState();

scene.start((dt) => {
  characterManager.update(dt);
  poseEngine.update(dt);
});

// Drop the boot hint once the render loop is running.
const boot = document.getElementById('slx-boot');
if (boot) {
  boot.style.opacity = '0';
  setTimeout(() => boot.remove(), 700);
}

// --- HUD + voice -------------------------------------------------------------
const savedBody = localStorage.getItem(BODY_KEY) || DEFAULT_BODY;

const hud = new Hud({
  onMicToggle: () => voice.toggle(),
  onSubmit: (text) => {
    hud.addLog('you', text);
    runCommand(text);
  },
  onSelectBody: (which) => {
    characterManager.setActive(which);
    localStorage.setItem(BODY_KEY, which);
    hud.setActiveBody(characterManager.getActive());
    persistState(); // keep the man-state blob's `body` in sync with the selection
  },
});

const voice = new Voice({
  onResult: (text) => {
    hud.setTranscript(text, false);
    hud.addLog('you', text);
    runCommand(text);
  },
  onInterim: (text) => hud.setTranscript(text, true),
  onStateChange: (state, detail) => {
    if (state === 'listening') {
      hud.setMicActive(true);
      hud.setStatus('listening…');
    } else if (state === 'error') {
      hud.setMicActive(false);
      hud.setStatus(`mic error: ${detail || 'unknown'}`);
    } else {
      hud.setMicActive(false);
      hud.setStatus('ready');
    }
  },
});

// --- body selection: persistence + availability ------------------------------
// Reflect the saved choice immediately where possible (mannequin is always
// available); the realistic human only becomes selectable once it has loaded.
hud.setActiveBody(characterManager.getActive());

(async () => {
  try {
    await characterManager.ready;
  } catch (err) {
    console.error('[characterManager.ready]', err);
    hud.addLog('sys', `character failed to load: ${err?.message || err}`);
  }

  const available = characterManager.availableBodies();
  if (available.includes(savedBody) && savedBody !== characterManager.getActive()) {
    characterManager.setActive(savedBody);
  }
  // Now that we know what's really usable, populate the selector (this reveals
  // the 'human' option only when it's available) and reflect the active body.
  hud.setBodyOptions(characterManager.availableBodies(), characterManager.getActive());
})();

// --- command pipeline --------------------------------------------------------
let inFlight = false;

/**
 * Send a natural-language command to the brain and apply the returned Action.
 * Exposed as window.runCommand for debugging/testing.
 * @param {string} text
 */
async function runCommand(text) {
  const cmd = (text || '').trim();
  if (!cmd || inFlight) return;
  inFlight = true;
  hud.setThinking(true);
  hud.setStatus('thinking…');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), COMMAND_TIMEOUT_MS);

  try {
    // The state sent to the brain = the live body snapshot (exact current pose,
    // currentAction, posture, …) PLUS the rolling history of recent commands, so
    // relative/undo/repeat ("raise it higher", "do that again") have full context.
    const state = { ...poseEngine.getStateSummary(), history: commandHistory.slice() };
    const res = await fetch(`${API_BASE}/api/command`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: cmd, state }),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const action = data && data.action ? data.action : { durationMs: 800 };

    poseEngine.apply(action);
    // Record this turn in the rolling history and persist the new state (debounced)
    // so the memory survives a page reload and informs the next command.
    pushHistory(cmd, action);
    persistState();
    hud.addLog('man', action.say || '…');
    hud.setStatus('ready');
  } catch (err) {
    console.error('[runCommand]', err);
    if (err?.name === 'AbortError') {
      hud.addLog('sys', `command timed out after ${Math.round(COMMAND_TIMEOUT_MS / 1000)}s`);
      hud.setStatus('timed out — the brain took too long');
    } else {
      hud.addLog('sys', `command failed: ${err?.message || err}`);
      hud.setStatus('error — is the API server running? (npm run dev)');
    }
  } finally {
    clearTimeout(timer);
    hud.setThinking(false);
    inFlight = false;
  }
}

window.runCommand = runCommand;

// --- history + persistence helpers -------------------------------------------
/** A short, human-readable summary of an applied Action (for the command history). */
function summarizeAction(action) {
  if (!action || typeof action !== 'object') return '';
  if (action.say) return String(action.say).slice(0, 80);
  if (action.moveTo) {
    const t = action.moveTo.target;
    return t ? `walk to ${t}` : 'walk';
  }
  if (action.sequence) return 'animate';
  if (action.pose && action.root) return 'pose+move';
  if (action.pose) return 'pose';
  if (action.root) return 'move';
  if (action.lookAt) return 'look';
  return 'act';
}

/** Append a turn to the rolling history, trimmed to the last HISTORY_MAX entries. */
function pushHistory(cmd, action) {
  commandHistory.push({ cmd: String(cmd || '').slice(0, 120), result: summarizeAction(action) });
  if (commandHistory.length > HISTORY_MAX) commandHistory = commandHistory.slice(-HISTORY_MAX);
}

// Debounced localStorage write of the whole man-state blob (pose + root + posture
// + active body + history) so reloads resume where we left off without thrashing
// storage on every keystroke/action.
let persistTimer = null;
function persistState() {
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    persistTimer = null;
    try {
      const blob = {
        v: STATE_VERSION,
        engine: poseEngine.serialize(),
        history: commandHistory,
        body: characterManager.getActive(),
        ts: Date.now(),
      };
      localStorage.setItem(STATE_KEY, JSON.stringify(blob));
    } catch (err) {
      // Storage may be full or unavailable (private mode) — never break the app.
      console.warn('[persistState]', err);
    }
  }, 250);
}

/**
 * Restore the saved man-state on boot: the rolling history + the body's pose/root
 * (applied INSTANTLY via PoseEngine.restore). Guards against missing/corrupt/old
 * storage (returns false and leaves the defaults in place). Body selection keeps
 * using its own persisted key (handled below); the blob's `body` is informational.
 */
function restoreState() {
  let blob;
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (!raw) return false;
    blob = JSON.parse(raw);
  } catch {
    return false; // corrupt JSON — ignore and start fresh
  }
  if (!blob || typeof blob !== 'object' || blob.v !== STATE_VERSION) return false;
  try {
    if (Array.isArray(blob.history)) {
      commandHistory = blob.history
        .filter((h) => h && typeof h.cmd === 'string')
        .slice(-HISTORY_MAX)
        .map((h) => ({ cmd: String(h.cmd).slice(0, 120), result: String(h.result || '').slice(0, 80) }));
    }
    if (blob.engine) poseEngine.restore(blob.engine);
    return true;
  } catch (err) {
    console.warn('[restoreState]', err);
    return false;
  }
}

/** Wipe the saved man-state and clear history (manual reset via window.slavex). */
function resetState() {
  if (persistTimer) {
    clearTimeout(persistTimer);
    persistTimer = null;
  }
  commandHistory = [];
  try {
    localStorage.removeItem(STATE_KEY);
  } catch {
    /* ignore */
  }
}

// --- boot status -------------------------------------------------------------
if (!voice.supported) {
  hud.setStatus('voice not supported here — use the text box (Chrome recommended)');
} else {
  hud.setStatus('ready — tap the mic or type a command');
}
hud.addLog(
  'sys',
  'Online. Try: "raise your right arm", "wave", "sit down", "walk to the kitchen". Tap ? for more.'
);

// Expose a few handles for debugging in the console. `resetState()` wipes the
// persisted memory (pose + history) and `getHistory()` peeks at the rolling log.
window.slavex = {
  scene,
  apartment,
  characterManager,
  poseEngine,
  voice,
  hud,
  THREE,
  rig,
  resetState,
  getHistory: () => commandHistory.slice(),
};
