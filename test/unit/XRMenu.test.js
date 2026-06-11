// =============================================================================
// XRMenu.test.js — the in-headset command UI: wrist panel buttons, the in-VR
// keyboard, command routing through the InputManager, and billboarding.
// Real three.js + Panel3D (canvas 2D is stubbed in setup).
// =============================================================================
import { describe, it, expect, vi, afterEach } from 'vitest';
import * as THREE from 'three';
import { XRMenu } from '../../src/xr/XRMenu.js';
import { clearWindowApp } from './_xrHelpers.js';

const QUICK = [
  ['Wave', 'wave'],
  ['Point', 'point at me'],
  ['Sit down', 'sit down'],
  ['Stand up', 'stand up'],
  ['Come here', 'come here'],
  ['Lie down', 'lie down'],
  ['Kitchen', 'walk to the kitchen'],
  ['Dance', 'dance'],
];

function makeMenu(opts = {}) {
  const input = 'input' in opts ? opts.input : { submitCommand: vi.fn(), submitText: vi.fn() };
  const onSwitchMode = vi.fn();
  const onExit = vi.fn();
  const onType = vi.fn();
  const onToggleVoice = vi.fn(() => true);
  const menu = new XRMenu({ input, onSwitchMode, onExit, onType, onToggleVoice, ...opts.overrides });
  return { menu, input, onSwitchMode, onExit, onType, onToggleVoice };
}

const button = (panel, id) => panel._buttons.find((b) => b.id === id);

afterEach(() => {
  clearWindowApp();
});

describe('construction', () => {
  it('builds the command panel + hidden keyboard and exposes the panels list', () => {
    const { menu } = makeMenu();
    expect(menu.commandPanel.mesh.name).toBe('Panel3D');
    expect(menu.keyboard.mesh.visible).toBe(false);
    expect(menu.panels).toEqual([menu.commandPanel]);
    expect(menu.keyboardVisible).toBe(false);
  });

  it('defaults every callback + input to safe no-ops', () => {
    const menu = new XRMenu();
    expect(() => {
      button(menu.commandPanel, 'q0').onSelect();
      button(menu.commandPanel, 'speak').onSelect();
      button(menu.commandPanel, 'type').onSelect();
      button(menu.commandPanel, 'switch').onSelect();
      button(menu.commandPanel, 'exit').onSelect();
    }).not.toThrow();
  });

  it('lays out 8 quick commands + 4 system buttons', () => {
    const { menu } = makeMenu();
    const ids = menu.commandPanel._buttons.map((b) => b.id);
    expect(ids).toEqual(['q0', 'q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'speak', 'type', 'switch', 'exit']);
  });
});

describe('mode + voice state reflection', () => {
  it.each([
    ['mr', 'To VR', 'virtual room'],
    ['vr', 'To MR', 'passthrough'],
    ['anything-else', 'To MR', 'passthrough'],
  ])('setMode(%s) relabels the switch button', (mode, label, sub) => {
    const { menu } = makeMenu();
    menu.setMode(mode);
    const b = button(menu.commandPanel, 'switch');
    expect(b.label).toBe(label);
    expect(b.sub).toBe(sub);
  });

  it('setVoiceActive toggles the speak button label and color', () => {
    const { menu } = makeMenu();
    menu.setVoiceActive(true);
    let b = button(menu.commandPanel, 'speak');
    expect(b.label).toBe('Listening…');
    expect(b.color).toContain('255, 71, 111');
    menu.setVoiceActive(false);
    b = button(menu.commandPanel, 'speak');
    expect(b.label).toBe('Speak');
    expect(b.color).toBeNull();
  });
});

describe('command panel actions', () => {
  it.each(QUICK)('quick command %s sends "%s" as a controller command', (label, cmd) => {
    const { menu, input } = makeMenu();
    const b = menu.commandPanel._buttons.find((x) => x.label === label);
    b.onSelect(b);
    expect(input.submitCommand).toHaveBeenCalledWith(cmd, 'controller');
  });

  it('speak toggles voice and reflects the returned state', () => {
    const { menu, onToggleVoice } = makeMenu();
    button(menu.commandPanel, 'speak').onSelect();
    expect(onToggleVoice).toHaveBeenCalled();
    expect(button(menu.commandPanel, 'speak').label).toBe('Listening…');
    onToggleVoice.mockReturnValue(false);
    button(menu.commandPanel, 'speak').onSelect();
    expect(button(menu.commandPanel, 'speak').label).toBe('Speak');
  });

  it('type/switch/exit forward to their callbacks', () => {
    const { menu, onType, onSwitchMode, onExit } = makeMenu();
    button(menu.commandPanel, 'type').onSelect();
    button(menu.commandPanel, 'switch').onSelect();
    button(menu.commandPanel, 'exit').onSelect();
    expect(onType).toHaveBeenCalledTimes(1);
    expect(onSwitchMode).toHaveBeenCalledTimes(1);
    expect(onExit).toHaveBeenCalledTimes(1);
  });
});

describe('command routing fallbacks', () => {
  it('falls back to submitText when submitCommand is missing', () => {
    const submitText = vi.fn();
    const { menu } = makeMenu({ input: { submitText } });
    menu._sendCommand('wave');
    expect(submitText).toHaveBeenCalledWith('wave');
  });

  it('falls back to window.runCommand with no input at all', () => {
    window.runCommand = vi.fn();
    const { menu } = makeMenu({ input: null });
    menu._sendCommand('wave');
    expect(window.runCommand).toHaveBeenCalledWith('wave');
  });

  it('silently drops the command when no sink exists', () => {
    const { menu } = makeMenu({ input: null });
    expect(() => menu._sendCommand('wave')).not.toThrow();
  });
});

describe('in-VR keyboard', () => {
  it('types into the buffer (capped at 120 chars) and echoes it on the banner', () => {
    const { menu } = makeMenu();
    menu._type('h');
    menu._type('i');
    expect(menu._typedBuffer).toBe('hi');
    expect(menu.keyboard._banner).toBe('hi');
    menu._typedBuffer = 'x'.repeat(119);
    menu._type('y');
    menu._type('z'); // over the cap -> trimmed back to 120
    expect(menu._typedBuffer).toHaveLength(120);
  });

  it('backspace removes the last char and blanks the banner at empty', () => {
    const { menu } = makeMenu();
    menu._type('a');
    menu._backspace();
    expect(menu._typedBuffer).toBe('');
    expect(menu.keyboard._banner).toBe(' ');
  });

  it('typing an empty chunk keeps the blank-banner placeholder', () => {
    const { menu } = makeMenu();
    menu._type('');
    expect(menu._typedBuffer).toBe('');
    expect(menu.keyboard._banner).toBe(' ');
  });

  it('keyboard letter/space/backspace/enter/close buttons work end-to-end', () => {
    const { menu, input } = makeMenu();
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera();
    menu.showKeyboard(scene, camera);
    button(menu.keyboard, 'k_h').onSelect();
    button(menu.keyboard, 'k_i').onSelect();
    button(menu.keyboard, 'k_space').onSelect();
    button(menu.keyboard, 'k_m').onSelect();
    button(menu.keyboard, 'k_back').onSelect();
    button(menu.keyboard, 'k_enter').onSelect();
    expect(input.submitCommand).toHaveBeenCalledWith('hi', 'keyboard');
    expect(menu.keyboardVisible).toBe(false);
    expect(menu._typedBuffer).toBe('');
  });

  it('enter with an empty buffer hides without sending', () => {
    const { menu, input } = makeMenu();
    menu.showKeyboard(new THREE.Scene(), new THREE.PerspectiveCamera());
    button(menu.keyboard, 'k_enter').onSelect();
    expect(input.submitCommand).not.toHaveBeenCalled();
    expect(menu.keyboardVisible).toBe(false);
  });

  it('the close key hides the keyboard and keeps the buffer unsent', () => {
    const { menu, input } = makeMenu();
    menu.showKeyboard(new THREE.Scene(), new THREE.PerspectiveCamera());
    button(menu.keyboard, 'k_q').onSelect();
    button(menu.keyboard, 'k_close').onSelect();
    expect(menu.keyboardVisible).toBe(false);
    expect(input.submitCommand).not.toHaveBeenCalled();
  });

  it('showKeyboard places the panel in front of the camera and registers it for raycasts', () => {
    const { menu } = makeMenu();
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera();
    camera.position.set(0, 1.6, 0);
    camera.lookAt(0, 1.6, -1); // facing -Z
    camera.updateMatrixWorld(true);
    menu.showKeyboard(scene, camera);
    expect(menu.keyboard.mesh.parent).toBe(scene);
    expect(menu.keyboard.mesh.visible).toBe(true);
    expect(menu.panels).toContain(menu.keyboard);
    expect(menu.keyboard.mesh.position.z).toBeCloseTo(-0.95, 3);
    expect(menu.keyboard.mesh.position.y).toBeCloseTo(1.15, 5);
    // Showing again neither re-parents nor duplicates the panel registration.
    menu.showKeyboard(scene, camera);
    expect(menu.panels.filter((p) => p === menu.keyboard)).toHaveLength(1);
  });

  it('falls back to -Z when the camera looks straight down (degenerate forward)', () => {
    const { menu } = makeMenu();
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera();
    camera.position.set(0, 2, 0);
    camera.lookAt(0, 0, 0); // straight down -> horizontal forward ~0
    camera.updateMatrixWorld(true);
    menu.showKeyboard(scene, camera);
    expect(menu.keyboard.mesh.position.z).toBeCloseTo(-0.95, 3);
  });

  it('_placeInFront without a camera is a no-op', () => {
    const { menu } = makeMenu();
    const before = menu.keyboard.mesh.position.clone();
    menu._placeInFront(menu.keyboard.mesh, null, 1, 1);
    expect(menu.keyboard.mesh.position.equals(before)).toBe(true);
  });

  it('hideKeyboard is safe when already hidden', () => {
    const { menu } = makeMenu();
    expect(() => menu.hideKeyboard()).not.toThrow();
    expect(menu.panels).toEqual([menu.commandPanel]);
  });
});

describe('per-frame update + dispose', () => {
  it('billboards the visible keyboard toward the camera', () => {
    const { menu } = makeMenu();
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera();
    camera.position.set(0, 1.6, 0);
    camera.updateMatrixWorld(true);
    menu.showKeyboard(scene, camera);
    camera.position.set(2, 1.6, 2);
    camera.updateMatrixWorld(true);
    const before = menu.keyboard.mesh.quaternion.clone();
    menu.update(0.016, camera);
    expect(menu.keyboard.mesh.quaternion.equals(before)).toBe(false);
  });

  it.each([
    ['hidden keyboard', false, new THREE.PerspectiveCamera()],
    ['no camera', true, null],
  ])('skips billboarding with %s', (_l, visible, camera) => {
    const { menu } = makeMenu();
    if (visible) menu.showKeyboard(new THREE.Scene(), new THREE.PerspectiveCamera());
    else menu.hideKeyboard();
    const before = menu.keyboard.mesh.quaternion.clone();
    menu.update(0.016, camera);
    expect(menu.keyboard.mesh.quaternion.equals(before)).toBe(true);
  });

  it('dispose hides the keyboard and disposes both panels', () => {
    const { menu } = makeMenu();
    const cmdSpy = vi.spyOn(menu.commandPanel, 'dispose');
    const kbdSpy = vi.spyOn(menu.keyboard, 'dispose');
    menu.showKeyboard(new THREE.Scene(), new THREE.PerspectiveCamera());
    menu.dispose();
    expect(menu.keyboardVisible).toBe(false);
    expect(cmdSpy).toHaveBeenCalled();
    expect(kbdSpy).toHaveBeenCalled();
  });
});
