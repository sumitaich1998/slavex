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

const poseEngine = new PoseEngine(characterManager, apartment.locations);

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
    const res = await fetch(`${API_BASE}/api/command`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: cmd, state: poseEngine.getStateSummary() }),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const action = data && data.action ? data.action : { durationMs: 800 };

    poseEngine.apply(action);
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

// Expose a few handles for debugging in the console.
window.slavex = { scene, apartment, characterManager, poseEngine, voice, hud, THREE, rig };
