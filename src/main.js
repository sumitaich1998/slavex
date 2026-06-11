// =============================================================================
// main.js  —  entry point. Wires the whole end-to-end pipeline together:
//   input (voice/text)  ->  slave-agent brain  ->  Action
//                       ->  PoseEngine.apply   ->  CharacterManager in the scene.
//
// The brain is now our OWN portable, BYO-key "slave-agent" (src/agent/*) — it runs
// the LLM call DIRECTLY in the browser, or proxies through Express when the user
// opts in (settings.useProxy). The proprietary cursor-agent is gone.
//
// This file is the INTEGRATION layer. Follow-up workers implement their MODULES
// only — XRManager (src/xr), InputManager (src/input), SettingsScreen (src/ui) —
// and should NOT need to edit main.js.
// =============================================================================

import * as THREE from 'three';
import { SceneManager } from './scene/SceneManager.js';
import { Apartment } from './scene/Apartment.js';
import { CharacterManager } from './character/CharacterManager.js';
import { PoseEngine } from './character/PoseEngine.js';
import { Hud } from './ui/Hud.js';
import * as rig from './character/rig.js';
import { API_BASE, COMMAND_TIMEOUT_MS } from './config.js';

// --- slave-agent brain (portable; browser + node) ----------------------------
import { think } from './agent/agent.js';
import { setSkillCatalog } from './agent/skills.js';
import { loadSettings, saveSettings, isConfigured } from './agent/settings.js';

// --- platform / XR / input scaffolding (interfaces; real impl is follow-up) ---
import { XRManager } from './xr/XRManager.js';
import { InputManager } from './input/InputManager.js';
import { SettingsScreen } from './ui/SettingsScreen.js';

const BODY_KEY = 'slavex.body';
const DEFAULT_BODY = 'mannequin';

// --- man state memory (persisted) --------------------------------------------
const STATE_KEY = 'slavex.state';
const STATE_VERSION = 1;
const HISTORY_MAX = 6; // rolling memory of the last N commands (text + result)

let commandHistory = [];

// --- scene / world -----------------------------------------------------------
const canvas =
  document.getElementById('app') || document.body.appendChild(document.createElement('canvas'));
canvas.id = 'app';

const scene = new SceneManager(canvas);

const apartment = new Apartment();
scene.add(apartment.object3D);

const characterManager = new CharacterManager();
scene.add(characterManager.object3D);

const poseEngine = new PoseEngine(characterManager, apartment.locations, {
  colliders: apartment.colliders,
  bounds: apartment.walkableBounds,
  surfaces: apartment.surfaces,
});

// Resume where we left off BEFORE the render loop starts so the first frame draws
// the persisted state (no flash of the default rest pose).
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

// --- BYO-key settings --------------------------------------------------------
// The live settings object (provider/model/apiKey/baseURL/useProxy). Mutated by
// the SettingsScreen; read on every command. NEVER log settings.apiKey.
let settings = loadSettings();

// --- skill catalog (browser): fetch the prebuilt bundle once -----------------
// The browser can't read .cursor/skills/, so we fetch the generated skills.json
// (scripts/build-skills.js) and install it as the in-memory catalog the prompt
// builder reads. Non-blocking; the brain still works (fallback) before it lands.
const catalogReady = loadSkillCatalog();

async function loadSkillCatalog() {
  try {
    const base = (import.meta && import.meta.env && import.meta.env.BASE_URL) || '/';
    const res = await fetch(`${base}skills.json`, { cache: 'force-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const n = setSkillCatalog(Array.isArray(data) ? data : []).length;
    console.log(`[slavex] loaded ${n} skills into the brain catalog`);
    return n;
  } catch (err) {
    console.warn('[slavex] could not load skills.json — brain runs with an empty catalog', err);
    setSkillCatalog([]);
    return 0;
  }
}

// --- HUD + unified input -----------------------------------------------------
const savedBody = localStorage.getItem(BODY_KEY) || DEFAULT_BODY;

// `hud` is referenced by the input callbacks (which only fire after user action,
// by which point it's assigned). Declared with `let` so input can close over it.
let hud;

// InputManager unifies ALL command sources (voice + text now; VR controllers
// later). Everything downstream listens to onCommand, so the input worker only
// edits src/input/InputManager.js.
const input = new InputManager({
  onCommand: (text, meta) => {
    if (meta && meta.source === 'voice') hud.setTranscript(text, false);
    hud.addLog('you', text);
    runCommand(text);
  },
  onInterim: (text) => hud.setTranscript(text, true),
  onVoiceStateChange: (state, detail) => {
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

hud = new Hud({
  onMicToggle: () => input.toggleVoice(),
  onSubmit: (text) => input.submitText(text),
  onSelectBody: (which) => {
    characterManager.setActive(which);
    localStorage.setItem(BODY_KEY, which);
    hud.setActiveBody(characterManager.getActive());
    persistState();
  },
});

// --- settings screen (first-run + reopenable) --------------------------------
const settingsScreen = new SettingsScreen({
  onSave: (saved) => {
    settings = saved;
    hud.addLog('sys', `Brain set: ${settings.provider}${settings.model ? ` · ${settings.model}` : ''}${settings.useProxy ? ' · via proxy' : ''}.`);
    hud.setStatus('ready — tap the mic or type a command');
  },
  onSkip: () => {
    hud.addLog('sys', 'Offline mode — using built-in motions. Open settings (⚙) to add an LLM key.');
    hud.setStatus('offline mode — built-in motions only');
  },
});

// Show on first run when nothing is configured (with a skip/offline option).
if (!isConfigured(settings)) settingsScreen.show(settings);

// --- platform: XR (VR / MR) --------------------------------------------------
// XRManager owns all WebXR concerns (stub for now). main.js only gates the two
// entry buttons on device support; the XR worker implements enter/exit.
const xr = new XRManager(scene);
const { vrBtn, mrBtn } = mountXrButtons();

xr.init()
  .then(({ vr, mr }) => {
    vrBtn.hidden = !vr;
    mrBtn.hidden = !mr;
  })
  .catch(() => {
    vrBtn.hidden = true;
    mrBtn.hidden = true;
  });

// --- body selection: persistence + availability ------------------------------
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
  hud.setBodyOptions(characterManager.availableBodies(), characterManager.getActive());
})();

// --- command pipeline --------------------------------------------------------
let inFlight = false;

/**
 * Send a natural-language command to the slave-agent brain and apply the Action.
 * The brain runs in-browser (or proxies when settings.useProxy) and NEVER throws —
 * it always returns a valid Action (deterministic fallback on any failure).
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
    // Make sure the skill catalog has had a chance to load for direct LLM calls
    // (cheap after the first await; the brain still works if it never arrives).
    // catalogReady is always a Promise (loadSkillCatalog never returns falsy),
    // so awaiting it directly is equivalent to the old `if (catalogReady)` guard.
    await catalogReady;

    // The state sent to the brain = the live body snapshot + the rolling history
    // of recent commands, so relative/undo/repeat have full context.
    const state = { ...poseEngine.getStateSummary(), history: commandHistory.slice() };

    const action = await think(cmd, state, settings, {
      apiBase: API_BASE,
      signal: controller.signal,
    });

    poseEngine.apply(action);
    pushHistory(cmd, action);
    persistState();
    hud.addLog('man', action.say || '…');
    hud.setStatus('ready');
  } catch (err) {
    // think() shouldn't throw, but guard the integration anyway.
    console.error('[runCommand]', err);
    hud.addLog('sys', `command failed: ${err?.message || err}`);
    hud.setStatus('error — see console');
  } finally {
    clearTimeout(timer);
    hud.setThinking(false);
    inFlight = false;
  }
}

window.runCommand = runCommand;

// --- XR entry buttons (gated; call into XRManager) ----------------------------
/** Minimal VR/MR button bar. The UI worker can restyle; logic stays here. */
function mountXrButtons() {
  const bar = document.createElement('div');
  bar.className = 'slx-xr-bar';
  bar.style.cssText = [
    'position:fixed',
    'right:16px',
    'bottom:max(120px, calc(120px + env(safe-area-inset-bottom)))',
    'z-index:11',
    'display:flex',
    'gap:8px',
    'pointer-events:none',
  ].join(';');

  const mk = (label, title) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.title = title;
    b.hidden = true;
    b.style.cssText = [
      'pointer-events:auto',
      'padding:9px 14px',
      'border-radius:999px',
      'border:1px solid rgba(255,255,255,0.14)',
      'background:rgba(17,20,31,0.72)',
      'backdrop-filter:blur(14px)',
      '-webkit-backdrop-filter:blur(14px)',
      'color:#eef0f6',
      'font:600 13px ui-sans-serif,system-ui,-apple-system,sans-serif',
      'cursor:pointer',
      'box-shadow:0 8px 24px rgba(0,0,0,0.35)',
    ].join(';');
    return b;
  };

  const vrBtn = mk('Enter VR', 'Enter immersive VR (Quest 3 / WebXR)');
  const mrBtn = mk('Enter MR', 'Enter passthrough mixed reality (WebXR)');
  vrBtn.addEventListener('click', () => xr.enterVR());
  mrBtn.addEventListener('click', () => xr.enterMR());

  bar.appendChild(vrBtn);
  bar.appendChild(mrBtn);
  document.body.appendChild(bar);
  return { vrBtn, mrBtn };
}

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
  // `cmd || ''` is defensive only: runCommand guards empty commands before
  // calling, so the fallback arm is unreachable in practice.
  /* v8 ignore next */
  commandHistory.push({ cmd: String(cmd || '').slice(0, 120), result: summarizeAction(action) });
  if (commandHistory.length > HISTORY_MAX) commandHistory = commandHistory.slice(-HISTORY_MAX);
}

// Debounced localStorage write of the whole man-state blob.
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
      console.warn('[persistState]', err);
    }
  }, 250);
}

/** Restore the saved man-state on boot (history + pose/root, applied instantly). */
function restoreState() {
  let blob;
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (!raw) return false;
    blob = JSON.parse(raw);
  } catch {
    return false;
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
if (!input.voiceSupported) {
  hud.setStatus('voice not supported here — use the text box (Chrome recommended)');
} else {
  hud.setStatus('ready — tap the mic or type a command');
}
hud.addLog(
  'sys',
  'Online. Try: "raise your right arm", "wave", "sit down", "walk to the kitchen". Tap ? for more.'
);

// --- debug / integration handles ---------------------------------------------
// Existing keys are kept for tooling (e2e). NEW: agent, settings, xr, input.
window.slavex = {
  // scene / character / engine
  scene,
  apartment,
  characterManager,
  poseEngine,
  hud,
  THREE,
  rig,
  // input + voice (voice kept for back-compat with older tooling)
  input,
  voice: input.voice,
  // platform
  xr,
  // brain
  agent: { think, reloadCatalog: loadSkillCatalog },
  settings: {
    get: () => settings,
    set: (partial) => {
      settings = saveSettings(partial);
      return settings;
    },
    open: () => settingsScreen.show(settings),
    isConfigured: () => isConfigured(settings),
    screen: settingsScreen,
  },
  // state memory
  resetState,
  getHistory: () => commandHistory.slice(),
};
