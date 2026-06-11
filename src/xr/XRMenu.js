// =============================================================================
// xr/XRMenu.js  —  the in-headset command UI (wrist command panel + keyboard)
// =============================================================================
// Builds the two in-VR control surfaces out of Panel3D and routes every action
// through the unified InputManager so a VR command is identical to a spoken/typed
// one downstream (main.js: onCommand -> brain -> PoseEngine):
//
//   * COMMAND PANEL  — a wrist-mounted panel (attached to the left controller grip)
//     with QUICK COMMANDS (wave, sit down, walk to the kitchen, dance, point, lie
//     down, come here, stand up), a push-to-talk SPEAK button (InputManager voice),
//     a TYPE button (AR: focus the dom-overlay text field; VR: the in-VR keyboard),
//     a VR<->MR SWITCH button, and EXIT.
//   * KEYBOARD       — a world-space QWERTY panel for free-text commands in VR
//     (where the page DOM / system keyboard isn't reachable). Enter submits the
//     buffer as a 'keyboard' command.
//
// XRManager owns the controllers + raycasting and calls setHover()/select()/update()
// here; this module owns layout, drawing and the command wiring. Nothing here
// touches the WebXR session directly.
// =============================================================================

import * as THREE from 'three';
import { Panel3D } from './Panel3D.js';

// The quick commands surfaced on the wrist panel. `cmd` is the natural-language
// command sent through InputManager exactly as if spoken/typed.
const QUICK_COMMANDS = [
  { label: 'Wave', cmd: 'wave' },
  { label: 'Point', cmd: 'point at me' },
  { label: 'Sit down', cmd: 'sit down' },
  { label: 'Stand up', cmd: 'stand up' },
  { label: 'Come here', cmd: 'come here' },
  { label: 'Lie down', cmd: 'lie down' },
  { label: 'Kitchen', cmd: 'walk to the kitchen' },
  { label: 'Dance', cmd: 'dance' },
];

const KEY_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];

export class XRMenu {
  /**
   * @param {{
   *   input: object,                         // InputManager (window.slavex.input)
   *   onSwitchMode: () => void,              // VR<->MR toggle
   *   onExit: () => void,                    // leave XR
   *   onType: () => void,                    // TYPE pressed (XRManager decides AR/VR)
   *   onToggleVoice: () => boolean,          // push-to-talk; returns new listening state
   * }} opts
   */
  constructor({ input, onSwitchMode, onExit, onType, onToggleVoice } = {}) {
    this.input = input || null;
    this._onSwitchMode = onSwitchMode || (() => {});
    this._onExit = onExit || (() => {});
    this._onType = onType || (() => {});
    this._onToggleVoice = onToggleVoice || (() => false);

    this._mode = 'vr'; // affects the SWITCH button label
    this._typedBuffer = '';

    this.commandPanel = this._buildCommandPanel();
    this.keyboard = this._buildKeyboard();
    this.keyboard.mesh.visible = false;

    // All interactive panels XRManager raycasts against (keyboard added when shown).
    this._panels = [this.commandPanel];

    // Billboard scratch.
    this._v = new THREE.Vector3();
  }

  /** Panels the controller laser can currently hit (command panel + visible kbd). */
  get panels() {
    return this._panels;
  }

  /** Reflect which immersive mode we're in on the SWITCH button label. */
  setMode(mode) {
    this._mode = mode === 'mr' ? 'mr' : 'vr';
    this.commandPanel.updateButton('switch', {
      label: this._mode === 'mr' ? 'To VR' : 'To MR',
      sub: this._mode === 'mr' ? 'virtual room' : 'passthrough',
    });
  }

  /** Reflect mic listening state on the SPEAK button. */
  setVoiceActive(active) {
    this.commandPanel.updateButton('speak', {
      label: active ? 'Listening…' : 'Speak',
      sub: active ? 'tap to stop' : 'push to talk',
      color: active ? 'rgba(255, 71, 111, 0.5)' : null,
    });
  }

  // --- command panel ---------------------------------------------------------
  _buildCommandPanel() {
    const panel = new Panel3D({ widthM: 0.26, heightM: 0.34, title: 'commands' });

    const buttons = [];
    // Quick commands: 2 columns x 4 rows in the upper portion.
    const cols = 2;
    const rows = 4;
    const gx = 0.05;
    const gy = 0.012;
    const x0 = 0.05;
    const y0 = 0.17;
    const areaW = 0.9;
    const areaH = 0.5;
    const bw = (areaW - gx * (cols - 1)) / cols;
    const bh = (areaH - gy * (rows - 1)) / rows;
    QUICK_COMMANDS.forEach((q, i) => {
      const c = i % cols;
      const r = (i / cols) | 0;
      buttons.push({
        id: `q${i}`,
        nx: x0 + c * (bw + gx),
        ny: y0 + r * (bh + gy),
        nw: bw,
        nh: bh,
        label: q.label,
        onSelect: () => this._sendCommand(q.cmd),
      });
    });

    // System row 1: Speak / Type.
    const sy0 = y0 + areaH + 0.025;
    const sh = 0.1;
    buttons.push({
      id: 'speak',
      nx: x0,
      ny: sy0,
      nw: bw,
      nh: sh,
      label: 'Speak',
      sub: 'push to talk',
      onSelect: () => {
        const active = this._onToggleVoice();
        this.setVoiceActive(!!active);
      },
    });
    buttons.push({
      id: 'type',
      nx: x0 + bw + gx,
      ny: sy0,
      nw: bw,
      nh: sh,
      label: 'Type',
      sub: 'keyboard',
      onSelect: () => this._onType(),
    });

    // System row 2: Switch / Exit.
    const sy1 = sy0 + sh + gy;
    buttons.push({
      id: 'switch',
      nx: x0,
      ny: sy1,
      nw: bw,
      nh: sh,
      label: 'To MR',
      sub: 'passthrough',
      onSelect: () => this._onSwitchMode(),
    });
    buttons.push({
      id: 'exit',
      nx: x0 + bw + gx,
      ny: sy1,
      nw: bw,
      nh: sh,
      label: 'Exit',
      sub: 'leave XR',
      color: 'rgba(255, 71, 111, 0.22)',
      onSelect: () => this._onExit(),
    });

    panel.setButtons(buttons);
    return panel;
  }

  // --- in-VR keyboard --------------------------------------------------------
  _buildKeyboard() {
    const panel = new Panel3D({ widthM: 0.62, heightM: 0.32, title: 'type a command' });
    const buttons = [];

    const top = 0.2;
    const keyH = 0.135;
    const gap = 0.01;
    const sideMargin = 0.03;

    KEY_ROWS.forEach((row, r) => {
      const n = row.length;
      const totalW = 1 - 2 * sideMargin;
      const keyW = (totalW - gap * (n - 1)) / n;
      // indent lower rows slightly so the keyboard looks staggered/natural
      const indent = sideMargin + r * keyW * 0.5;
      for (let c = 0; c < n; c++) {
        const ch = row[c];
        buttons.push({
          id: `k_${ch}`,
          nx: indent + c * (keyW + gap),
          ny: top + r * (keyH + gap),
          nw: keyW,
          nh: keyH,
          label: ch,
          big: true,
          onSelect: () => this._type(ch),
        });
      }
    });

    // Bottom action row: Space (wide), Back, Enter, Close.
    const by = top + 3 * (keyH + gap) + gap;
    const bh = keyH;
    buttons.push({ id: 'k_space', nx: 0.06, ny: by, nw: 0.4, nh: bh, label: 'Space', onSelect: () => this._type(' ') });
    buttons.push({ id: 'k_back', nx: 0.47, ny: by, nw: 0.16, nh: bh, label: '⌫', big: true, onSelect: () => this._backspace() });
    buttons.push({
      id: 'k_enter',
      nx: 0.64,
      ny: by,
      nw: 0.18,
      nh: bh,
      label: 'Enter',
      color: 'rgba(124, 108, 255, 0.35)',
      onSelect: () => this._submit(),
    });
    buttons.push({
      id: 'k_close',
      nx: 0.83,
      ny: by,
      nw: 0.11,
      nh: bh,
      label: '✕',
      big: true,
      color: 'rgba(255, 71, 111, 0.22)',
      onSelect: () => this.hideKeyboard(),
    });

    panel.setButtons(buttons);
    panel.setBanner('');
    return panel;
  }

  _type(ch) {
    this._typedBuffer = (this._typedBuffer + ch).slice(0, 120);
    this.keyboard.setBanner(this._typedBuffer || ' ');
  }

  _backspace() {
    this._typedBuffer = this._typedBuffer.slice(0, -1);
    this.keyboard.setBanner(this._typedBuffer || ' ');
  }

  _submit() {
    const text = this._typedBuffer.trim();
    this._typedBuffer = '';
    this.keyboard.setBanner('');
    this.hideKeyboard();
    if (text) this._sendCommand(text, 'keyboard');
  }

  _sendCommand(text, source = 'controller') {
    if (this.input && typeof this.input.submitCommand === 'function') {
      this.input.submitCommand(text, source);
    } else if (this.input && typeof this.input.submitText === 'function') {
      this.input.submitText(text); // graceful fallback to the existing text sink
    } else if (typeof window !== 'undefined' && typeof window.runCommand === 'function') {
      window.runCommand(text); // last-resort debug hook
    }
  }

  // --- keyboard show/hide (world-space, billboarded to the user) -------------
  /**
   * Show the in-VR keyboard ~0.9m in front of the camera, billboarded upright.
   * @param {THREE.Object3D} parent  scene to add into
   * @param {THREE.Camera} camera    XR camera (for placement)
   */
  showKeyboard(parent, camera) {
    this._typedBuffer = '';
    this.keyboard.setBanner('');
    const kb = this.keyboard.mesh;
    if (kb.parent !== parent) parent.add(kb);
    kb.visible = true;
    this._placeInFront(kb, camera, 0.95, 1.15);
    if (!this._panels.includes(this.keyboard)) this._panels.push(this.keyboard);
  }

  hideKeyboard() {
    this.keyboard.mesh.visible = false;
    this.keyboard.clearHover();
    const i = this._panels.indexOf(this.keyboard);
    if (i >= 0) this._panels.splice(i, 1);
  }

  get keyboardVisible() {
    return this.keyboard.mesh.visible;
  }

  _placeInFront(obj, camera, dist, height) {
    if (!camera) return;
    const camPos = camera.getWorldPosition(this._v.set(0, 0, 0)).clone();
    const fwd = new THREE.Vector3();
    camera.getWorldDirection(fwd);
    fwd.y = 0;
    if (fwd.lengthSq() < 1e-5) fwd.set(0, 0, -1);
    fwd.normalize();
    obj.position.set(camPos.x + fwd.x * dist, height, camPos.z + fwd.z * dist);
    obj.lookAt(camPos.x, height, camPos.z);
  }

  // --- per-frame -------------------------------------------------------------
  /** Called by XRManager each XR frame (keyboard stays facing the user). */
  update(_dt, camera) {
    if (this.keyboard.mesh.visible && camera) {
      const camPos = camera.getWorldPosition(this._v.set(0, 0, 0));
      this.keyboard.mesh.lookAt(camPos.x, this.keyboard.mesh.position.y, camPos.z);
    }
  }

  dispose() {
    this.hideKeyboard();
    this.commandPanel.dispose();
    this.keyboard.dispose();
  }
}
