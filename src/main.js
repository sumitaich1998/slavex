// =============================================================================
// main.js  —  entry point. Wires the whole end-to-end pipeline together:
//   voice/text  ->  POST /api/command  ->  brain (cursor-agent)  ->  Action
//               ->  PoseEngine.apply   ->  Character moves in the SceneManager.
// =============================================================================

import * as THREE from 'three';
import { SceneManager } from './scene/SceneManager.js';
import { Apartment } from './scene/Apartment.js';
import { Character } from './character/Character.js';
import { PoseEngine } from './character/PoseEngine.js';
import { Voice } from './voice/Voice.js';
import { Hud } from './ui/Hud.js';
import { API_BASE, COMMAND_TIMEOUT_MS } from './config.js';

// --- scene / world -----------------------------------------------------------
const canvas = document.getElementById('app') || document.body.appendChild(document.createElement('canvas'));
canvas.id = 'app';

const scene = new SceneManager(canvas);

const apartment = new Apartment();
scene.add(apartment.object3D);

const character = new Character();
scene.add(character.object3D);

const poseEngine = new PoseEngine(character, apartment.locations);

scene.start((dt) => {
  character.update(dt);
  poseEngine.update(dt);
});

// --- HUD + voice -------------------------------------------------------------
const hud = new Hud({ onMicToggle: () => voice.toggle() });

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
    hud.addLog('sys', `command failed: ${err?.message || err}`);
    hud.setStatus('error — is the API server running? (npm run dev)');
  } finally {
    clearTimeout(timer);
    hud.setThinking(false);
    inFlight = false;
  }
}

window.runCommand = runCommand;

// --- text input fallback (so commands can be typed without a mic) ------------
// Kept simple and self-contained here; useful for testing the whole pipeline.
(function mountTextInput() {
  const form = document.createElement('form');
  form.setAttribute('autocomplete', 'off');
  Object.assign(form.style, {
    position: 'fixed',
    right: '12px',
    bottom: '12px',
    display: 'flex',
    gap: '8px',
    zIndex: '10',
  });

  const input = document.createElement('input');
  input.type = 'text';
  input.placeholder = 'Type a command (e.g. "raise your right arm")';
  Object.assign(input.style, {
    width: 'min(360px, 60vw)',
    padding: '10px 12px',
    borderRadius: '10px',
    border: '1px solid rgba(255,255,255,.15)',
    background: 'rgba(16,18,26,.7)',
    color: '#e7e9ee',
    fontSize: '14px',
    outline: 'none',
  });

  const btn = document.createElement('button');
  btn.type = 'submit';
  btn.textContent = 'Send';
  Object.assign(btn.style, {
    padding: '10px 14px',
    borderRadius: '10px',
    border: 'none',
    background: '#2b6cf6',
    color: '#fff',
    fontSize: '14px',
    cursor: 'pointer',
  });

  form.appendChild(input);
  form.appendChild(btn);
  document.body.appendChild(form);

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    hud.addLog('you', text);
    runCommand(text);
  });
})();

// --- boot status -------------------------------------------------------------
if (!voice.supported) {
  hud.setStatus('voice not supported in this browser — use the text box (Chrome recommended)');
} else {
  hud.setStatus('ready — tap the mic or type a command');
}
hud.addLog('sys', 'Foundation online. Try: "raise your right arm", "wave", "sit down", "walk to the kitchen".');

// Expose a few handles for debugging in the console.
window.slavex = { scene, apartment, character, poseEngine, voice, hud, THREE };
