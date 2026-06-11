// =============================================================================
// XRManager — feature detection, VR/MR session lifecycle, desktop-view restore,
// locomotion (teleport + snap-turn), MR placement (hit-test/anchors/shadow),
// controller wiring, menu raycasting, and the in-headset action handlers.
// Real three.js objects + the fakes from _xrHelpers; GLTF controller models and
// navigator.xr are mocked at the boundary.
// =============================================================================
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as THREE from 'three';
import {
  fakeSceneManager,
  fakeSession,
  makeXR,
  stubNavigator,
  clearWindowApp,
  fakePoseEngine,
} from './_xrHelpers.js';
import { flush } from '../helpers/fakes.js';

const factoryState = vi.hoisted(() => ({ mode: 'ok' }));
vi.mock('three/addons/webxr/XRControllerModelFactory.js', () => ({
  XRControllerModelFactory: class {
    constructor() {
      if (factoryState.mode === 'ctor-throw') throw new Error('no profiles');
    }
    createControllerModel() {
      if (factoryState.mode === 'model-throw') throw new Error('no model');
      return new THREE.Group();
    }
  },
}));

import { XRManager } from '../../src/xr/XRManager.js';

let warnSpy;
beforeEach(() => {
  factoryState.mode = 'ok';
  clearWindowApp();
  warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  clearWindowApp();
  vi.unstubAllGlobals();
  warnSpy.mockRestore();
});

/** Build a manager wired to fakes and (optionally) enter a mode. */
async function setup({ mode = null, sm: smOpts, session: sessionOpts, xr: xrOpts } = {}) {
  const sm = fakeSceneManager(smOpts);
  const session = fakeSession(sessionOpts);
  const requestSession = vi.fn().mockResolvedValue(session);
  stubNavigator(makeXR({ requestSession, ...(xrOpts || {}) }));
  const xrm = new XRManager(sm);
  let ok;
  if (mode === 'vr') ok = await xrm.enterVR();
  if (mode === 'mr') ok = await xrm.enterMR();
  return { xrm, sm, session, requestSession, ok };
}

/** Fire a controller 'connected' event with a given handedness/gamepad. */
function connect(xrm, i, handedness, gamepad = { axes: [0, 0, 0, 0] }) {
  xrm._controllers[i].dispatchEvent({ type: 'connected', data: { handedness, gamepad } });
}

describe('feature detection', () => {
  it('is unsupported without navigator.xr', async () => {
    vi.stubGlobal('navigator', {});
    const xrm = new XRManager(fakeSceneManager());
    expect(xrm.supported).toBe(false);
    expect(await xrm.init()).toEqual({ supported: false, vr: false, mr: false });
    expect(await xrm.enterVR()).toBe(false);
    expect(warnSpy).toHaveBeenCalledWith('[XRManager] WebXR not available in this browser.');
  });

  it('probes vr/mr support and caches the result', async () => {
    const isSessionSupported = vi.fn().mockResolvedValue(true);
    stubNavigator(makeXR({ isSessionSupported }));
    const xrm = new XRManager(fakeSceneManager());
    expect(await xrm.init()).toEqual({ supported: true, vr: true, mr: true });
    await xrm.isVRSupported();
    await xrm.isARSupported();
    expect(isSessionSupported).toHaveBeenCalledTimes(2); // cached after init
    expect(isSessionSupported).toHaveBeenCalledWith('immersive-vr');
    expect(isSessionSupported).toHaveBeenCalledWith('immersive-ar');
  });

  it('treats a missing/throwing isSessionSupported as unsupported', async () => {
    stubNavigator({ requestSession: vi.fn() }); // no isSessionSupported at all
    const a = new XRManager(fakeSceneManager());
    expect(await a.isVRSupported()).toBe(false);

    stubNavigator(makeXR({ isSessionSupported: vi.fn().mockRejectedValue(new Error('nope')) }));
    const b = new XRManager(fakeSceneManager());
    expect(await b.isARSupported()).toBe(false);
  });
});

describe('mode events', () => {
  it('onModeChange subscribes, unsubscribes, and survives throwing listeners', async () => {
    const { xrm } = await setup();
    expect(xrm.mode).toBe('none');
    expect(typeof xrm.onModeChange('not a fn')).toBe('function'); // safe no-op

    const seen = [];
    const bad = vi.fn(() => {
      throw new Error('listener boom');
    });
    const unsub = xrm.onModeChange((m) => seen.push(m));
    xrm.onModeChange(bad);
    await xrm.enterVR();
    expect(seen).toEqual(['vr']);
    expect(bad).toHaveBeenCalled();
    expect(warnSpy.mock.calls.some((c) => String(c[0]).includes('listener threw'))).toBe(true);

    unsub();
    await xrm.exitXR();
    expect(seen).toEqual(['vr']); // unsubscribed before the 'none' event
  });

  it('toggleMode from none is a no-op returning false', async () => {
    const { xrm } = await setup();
    expect(await xrm.toggleMode()).toBe(false);
  });
});

describe('enterVR lifecycle', () => {
  it('starts a vr session and builds the full XR runtime', async () => {
    const { xrm, sm, session, requestSession, ok } = await setup({ mode: 'vr' });
    expect(ok).toBe(true);
    expect(requestSession).toHaveBeenCalledWith('immersive-vr', {
      optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'],
    });
    expect(sm.renderer.xr.setReferenceSpaceType).toHaveBeenCalledWith('local-floor');
    expect(sm.renderer.xr.enabled).toBe(true);
    expect(sm.renderer.xr.setSession).toHaveBeenCalledWith(session);
    expect(xrm.mode).toBe('vr');

    // Rig: in scene, camera inside, placed at the VR stand spot.
    expect(xrm._rig.parent).toBe(sm.scene);
    expect(sm.camera.parent).toBe(xrm._rig);
    expect(xrm._rig.position.x).toBeCloseTo(2.0, 5);
    expect(xrm._rig.position.z).toBeCloseTo(2.2, 5);
    expect(sm.controls.enabled).toBe(false);
    expect(sm.setXRRendering).toHaveBeenCalledWith(true);
    expect(typeof sm._frameCb).toBe('function');

    // Menu camera-locked until a controller binds; teleport marker hidden.
    expect(xrm._menu.commandPanel.mesh.parent).toBe(sm.camera);
    expect(xrm._menu.commandPanel.mesh.visible).toBe(true);
    expect(xrm._teleportMarker.visible).toBe(false);
    expect(xrm._controllers).toHaveLength(2);
  });

  it('entering the same mode twice short-circuits', async () => {
    const { xrm, requestSession } = await setup({ mode: 'vr' });
    expect(await xrm.enterVR()).toBe(true);
    expect(requestSession).toHaveBeenCalledTimes(1);
  });

  it('requestSession failure warns and returns false', async () => {
    const sm = fakeSceneManager();
    stubNavigator(makeXR({ requestSession: vi.fn().mockRejectedValue(new Error('denied')) }));
    const xrm = new XRManager(sm);
    expect(await xrm.enterVR()).toBe(false);
    expect(xrm.mode).toBe('none');
    expect(warnSpy.mock.calls.some((c) => String(c[0]).includes("requestSession('immersive-vr') failed"))).toBe(true);
  });

  it('renderer.xr.setSession failure ends the session and backs out', async () => {
    const setSession = vi.fn().mockRejectedValue(new Error('no layer'));
    const { xrm, sm, session, ok } = await setup({ mode: 'vr', sm: { setSession } });
    expect(ok).toBe(false);
    expect(session.end).toHaveBeenCalled();
    expect(sm.renderer.xr.enabled).toBe(false);
    expect(xrm.mode).toBe('none');
  });

  it('controller-model factory failures degrade to lasers only', async () => {
    factoryState.mode = 'ctor-throw';
    const a = await setup({ mode: 'vr' });
    expect(a.ok).toBe(true);
    expect(warnSpy.mock.calls.some((c) => String(c[0]).includes('controller models unavailable'))).toBe(true);

    factoryState.mode = 'model-throw'; // createControllerModel throws per-grip
    const b = await setup({ mode: 'vr' });
    expect(b.ok).toBe(true);
  });

  it('exit restores the desktop camera, controls, and sizing exactly', async () => {
    const { xrm, sm, session } = await setup({ mode: 'vr' });
    const desktopPos = xrm._camSnapshot.pos.clone();
    sm.camera.position.set(9, 9, 9); // headset moved the camera
    await xrm.exitXR();

    expect(session.end).toHaveBeenCalled();
    expect(xrm.mode).toBe('none');
    expect(xrm._session).toBeNull();
    expect(sm.camera.parent).toBeNull();
    expect(xrm._rig.parent).toBeNull();
    expect(sm.camera.position.equals(desktopPos)).toBe(true);
    expect(sm.controls.enabled).toBe(true);
    expect(sm.controls.update).toHaveBeenCalled();
    expect(sm.setXRRendering).toHaveBeenLastCalledWith(false);
    expect(sm._unsub).toHaveBeenCalled(); // frame hook released
    expect(sm._resize).toHaveBeenCalled();
    expect(xrm._menu.commandPanel.mesh.visible).toBe(false);
  });

  it('a device-initiated end event runs cleanup exactly once', async () => {
    const { xrm, session, sm } = await setup({ mode: 'vr' });
    session._fire('end');
    session._fire('end'); // duplicate must be ignored
    expect(xrm.mode).toBe('none');
    expect(sm.setXRRendering.mock.calls.filter(([v]) => v === false)).toHaveLength(1);
  });

  it('exitXR with no session is a quiet no-op; a rejecting end is tolerated', async () => {
    const { xrm } = await setup();
    await expect(xrm.exitXR()).resolves.toBeUndefined();

    const failing = await setup({ mode: 'vr' });
    failing.session.end = vi.fn(() => Promise.reject(new Error('already over')));
    await expect(failing.xrm.exitXR()).resolves.toBeUndefined();
  });

  it('a missing OrbitControls and a throwing _resize are tolerated', async () => {
    const _resize = vi.fn(() => {
      throw new Error('no canvas');
    });
    const { xrm } = await setup({ mode: 'vr', sm: { controls: null, _resize } });
    await expect(xrm.exitXR()).resolves.toBeUndefined();
    expect(xrm.mode).toBe('none');
  });
});

describe('VR locomotion', () => {
  async function vrWithControllers() {
    const out = await setup({ mode: 'vr' });
    connect(out.xrm, 0, 'left', { axes: [0, 0, 0, 0] });
    connect(out.xrm, 1, 'right', { axes: [0, 0, 0, 0] });
    return out;
  }

  it('does nothing until a controller is connected', async () => {
    const { xrm, sm } = await setup({ mode: 'vr' });
    expect(() => sm._frameCb(0.016, null)).not.toThrow();
    expect(xrm._aiming).toBe(false);
  });

  it('aims with the left stick, shows the marker, and teleports on release', async () => {
    const { xrm, sm } = await vrWithControllers();
    const ctrl = xrm._controllers[0];
    ctrl.position.set(0, 1.5, 0);
    ctrl.rotation.x = -Math.PI / 2; // point straight down
    sm.scene.updateMatrixWorld(true);

    ctrl.userData.gamepad.axes = [0, 0, 0, -1]; // push forward
    sm._frameCb(0.016, null);
    expect(xrm._aiming).toBe(true);
    expect(xrm._teleportMarker.visible).toBe(true);
    expect(xrm._teleportTarget).toBeTruthy();

    const head = sm.camera.getWorldPosition(new THREE.Vector3());
    const target = { ...xrm._teleportTarget };
    ctrl.userData.gamepad.axes = [0, 0, 0, 0]; // release -> commit
    sm._frameCb(0.016, null);
    expect(xrm._aiming).toBe(false);
    expect(xrm._teleportMarker.visible).toBe(false);
    // The rig moved so the head lands on the target.
    expect(xrm._rig.position.x).toBeCloseTo(target.x - (head.x - 2.0), 5);
    expect(xrm._rig.position.z).toBeCloseTo(target.z - (head.z - 2.2), 5);
  });

  it('a ray that does not hit the floor hides the marker (and commits nothing)', async () => {
    const { xrm, sm } = await vrWithControllers();
    const ctrl = xrm._controllers[0];
    ctrl.position.set(0, 1.5, 0); // default orientation: pointing horizontally
    sm.scene.updateMatrixWorld(true);
    ctrl.userData.gamepad.axes = [0, 0, 0, -1];
    sm._frameCb(0.016, null);
    expect(xrm._teleportMarker.visible).toBe(false);
    expect(xrm._teleportTarget).toBeNull();

    const rigBefore = xrm._rig.position.clone();
    ctrl.userData.gamepad.axes = [0, 0, 0, 0];
    sm._frameCb(0.016, null);
    expect(xrm._rig.position.equals(rigBefore)).toBe(true);
  });

  it('a ray from below the floor is rejected (t <= 0)', async () => {
    const { xrm, sm } = await vrWithControllers();
    const ctrl = xrm._controllers[0];
    ctrl.position.set(0, -1, 0); // below the floor, still pointing down
    ctrl.rotation.x = -Math.PI / 2;
    xrm._rig.position.set(0, 0, 0);
    sm.scene.updateMatrixWorld(true);
    ctrl.userData.gamepad.axes = [0, 0, 0, -1];
    sm._frameCb(0.016, null);
    expect(xrm._teleportTarget).toBeNull();
  });

  it('clamps the teleport target to the apartment walkable bounds', async () => {
    window.slavex = { apartment: { walkableBounds: { minX: -1, maxX: 1, minZ: -1, maxZ: 1 } } };
    const { xrm, sm } = await vrWithControllers();
    const ctrl = xrm._controllers[0];
    ctrl.position.set(0, 1.5, 0);
    ctrl.rotation.set(-Math.PI / 2 + 0.6, 0, 0); // long, shallow downward ray
    sm.scene.updateMatrixWorld(true);
    ctrl.userData.gamepad.axes = [0, 0, 0, -1];
    sm._frameCb(0.016, null);
    const t = xrm._teleportTarget;
    expect(t.x).toBeGreaterThanOrEqual(-0.7);
    expect(t.x).toBeLessThanOrEqual(0.7);
    expect(t.z).toBeGreaterThanOrEqual(-0.7);
    expect(t.z).toBeLessThanOrEqual(0.7);
  });

  it('snap-turn rotates 30deg per flick, requires release to re-prime', async () => {
    const { xrm, sm } = await vrWithControllers();
    const yaw0 = xrm._rig.rotation.y;
    const right = xrm._controllers[1];

    right.userData.gamepad.axes = [0, 0, 0.9, 0]; // flick right
    sm._frameCb(0.016, null);
    expect(xrm._rig.rotation.y).toBeCloseTo(yaw0 - Math.PI / 6, 5);

    sm._frameCb(0.016, null); // still held: no second turn
    expect(xrm._rig.rotation.y).toBeCloseTo(yaw0 - Math.PI / 6, 5);

    right.userData.gamepad.axes = [0, 0, 0, 0]; // release re-primes
    sm._frameCb(0.016, null);
    right.userData.gamepad.axes = [0, 0, -0.9, 0]; // flick left
    sm._frameCb(0.016, null);
    expect(xrm._rig.rotation.y).toBeCloseTo(yaw0, 5);
  });

  it('reads touchpad axes when the gamepad has no thumbstick pair', async () => {
    const { xrm, sm } = await setup({ mode: 'vr' });
    connect(xrm, 0, 'left', { axes: [0, -1] }); // 2-axis touchpad
    const ctrl = xrm._controllers[0];
    ctrl.position.set(0, 1.5, 0);
    ctrl.rotation.x = -Math.PI / 2;
    sm.scene.updateMatrixWorld(true);
    sm._frameCb(0.016, null);
    expect(xrm._aiming).toBe(true);
    // Degenerate gamepads resolve to neutral sticks.
    expect(xrm._stick(null)).toEqual({ x: 0, y: 0 });
    expect(xrm._stick({})).toEqual({ x: 0, y: 0 });
    expect(xrm._stick({ axes: [] })).toEqual({ x: 0, y: 0 });
  });
});

describe('controller wiring + menu attachment', () => {
  it('left controller takes the wrist panel; disconnect falls back to the camera', async () => {
    const { xrm, sm } = await setup({ mode: 'vr' });
    connect(xrm, 0, 'left');
    expect(xrm._leftIndex).toBe(0);
    expect(xrm._menu.commandPanel.mesh.parent).toBe(xrm._grips[0]);

    connect(xrm, 1, 'right');
    expect(xrm._rightIndex).toBe(1);

    xrm._controllers[0].dispatchEvent({ type: 'disconnected' });
    expect(xrm._leftIndex).toBeNull();
    expect(xrm._menu.commandPanel.mesh.parent).toBe(sm.camera);

    xrm._controllers[1].dispatchEvent({ type: 'disconnected' });
    expect(xrm._rightIndex).toBeNull();
  });

  it('unknown handedness still hosts the panel (first controller wins)', async () => {
    const { xrm } = await setup({ mode: 'vr' });
    connect(xrm, 1, undefined);
    expect(xrm._leftIndex).toBe(1);
    expect(xrm._menu.commandPanel.mesh.parent).toBe(xrm._grips[1]);
    connect(xrm, 0, undefined); // second unknown: left slot already taken
    expect(xrm._leftIndex).toBe(1);
  });

  it('squeeze toggles the wrist panel visibility', async () => {
    const { xrm } = await setup({ mode: 'vr' });
    const mesh = xrm._menu.commandPanel.mesh;
    expect(mesh.visible).toBe(true);
    xrm._controllers[0].dispatchEvent({ type: 'squeezestart' });
    expect(mesh.visible).toBe(false);
    xrm._controllers[0].dispatchEvent({ type: 'squeezestart' });
    expect(mesh.visible).toBe(true);
    // Pre-session managers tolerate a squeeze with no menu.
    const bare = new XRManager(fakeSceneManager());
    expect(() => bare._onSqueeze(0)).not.toThrow();
  });
});

describe('menu raycasting + select', () => {
  it('hits a visible panel through the real raycaster and hovers/selects it', async () => {
    const { xrm, sm } = await setup({ mode: 'vr' });
    xrm._onType(); // VR: opens the in-VR keyboard in the scene
    const kb = xrm._menu.keyboard;
    expect(kb.mesh.visible).toBe(true);
    sm.scene.updateMatrixWorld(true);

    // Aim a controller straight at the keyboard's front face.
    const ctrl = xrm._controllers[0];
    xrm._rig.remove(ctrl);
    sm.scene.add(ctrl);
    const camPos = sm.camera.getWorldPosition(new THREE.Vector3());
    ctrl.position.copy(camPos);
    ctrl.lookAt(kb.mesh.position);
    ctrl.rotateY(Math.PI); // a Group's -Z must face the target (ray direction)
    sm.scene.updateMatrixWorld(true);

    const hit = xrm._raycastMenu(ctrl);
    expect(hit).toBeTruthy();
    expect(hit.panel).toBe(kb);
    expect(hit.uv).toBeTruthy();

    const hover = vi.spyOn(kb, 'setHoverByUV');
    const clearCmd = vi.spyOn(xrm._menu.commandPanel, 'clearHover');
    xrm._updatePointers();
    expect(hover).toHaveBeenCalled();
    expect(clearCmd).toHaveBeenCalled();
    const laser = ctrl.children.find((o) => o.userData && o.userData.line);
    expect(laser.userData.cursor.visible).toBe(true);
    expect(laser.userData.line.scale.z).toBeCloseTo(hit.distance, 5);

    const select = vi.spyOn(kb, 'selectAtUV');
    xrm._onSelect(0);
    expect(select).toHaveBeenCalledWith(hit.uv);
  });

  it('misses return null and clear all hover', async () => {
    const { xrm, sm } = await setup({ mode: 'vr' });
    const ctrl = xrm._controllers[0];
    ctrl.position.set(0, 1.5, 0); // pointing at nothing
    sm.scene.updateMatrixWorld(true);
    expect(xrm._raycastMenu(ctrl)).toBeNull();
    const clearCmd = vi.spyOn(xrm._menu.commandPanel, 'clearHover');
    xrm._updatePointers();
    expect(clearCmd).toHaveBeenCalled();
    expect(() => xrm._onSelect(0)).not.toThrow();
    expect(() => xrm._onSelect(9)).not.toThrow(); // no such controller
  });

  it('returns null when every panel mesh is hidden', async () => {
    const { xrm, sm } = await setup({ mode: 'vr' });
    xrm._menu.commandPanel.mesh.visible = false;
    sm.scene.updateMatrixWorld(true);
    expect(xrm._raycastMenu(xrm._controllers[0])).toBeNull();
  });
});

describe('MR (passthrough) lifecycle', () => {
  function mrWorld() {
    const scene = new THREE.Scene();
    const apartmentObj = new THREE.Group();
    apartmentObj.name = 'Apartment';
    const characterObj = new THREE.Group();
    characterObj.name = 'CharacterManager';
    scene.add(apartmentObj);
    scene.add(characterObj);
    const poseEngine = fakePoseEngine({
      root: { x: 0.5, z: -0.25 },
      serialize: vi.fn(() => ({ pose: { Head: [1, 2, 3] }, root: { x: 9 } })),
      restore: vi.fn(),
    });
    window.slavex = {
      apartment: { object3D: apartmentObj },
      characterManager: { object3D: characterObj },
      poseEngine,
      input: {},
    };
    return { scene, apartmentObj, characterObj, poseEngine };
  }

  it('starts an ar session with dom-overlay and hides the virtual apartment', async () => {
    const world = mrWorld();
    const { xrm, sm, requestSession, ok } = await setup({ mode: 'mr', sm: { scene: world.scene } });
    expect(ok).toBe(true);
    expect(xrm.mode).toBe('mr');

    const [sessionMode, opts] = requestSession.mock.calls[0];
    expect(sessionMode).toBe('immersive-ar');
    expect(opts.requiredFeatures).toEqual(['local-floor']);
    expect(opts.optionalFeatures).toContain('hit-test');
    expect(opts.domOverlay).toEqual({ root: document.body });

    // See-through + apartment hidden + character reparented under the placement.
    expect(world.scene.background).toBeNull();
    expect(sm.renderer.setClearAlpha).toHaveBeenCalledWith(0);
    expect(world.apartmentObj.visible).toBe(false);
    expect(world.characterObj.parent).toBe(xrm._placement);
    expect(xrm._shadow.parent).toBe(xrm._placement);
    expect(world.poseEngine.serialize).toHaveBeenCalled();
    expect(world.poseEngine.restore).toHaveBeenCalledWith({ root: { x: 0, y: 0, z: 0, faceDeg: 0 }, pose: {} });

    await flush();
    expect(xrm._hitTestSource).toBeTruthy(); // viewer-space hit test wired
  });

  it('teardown restores background, alpha, apartment, character, and pose', async () => {
    const world = mrWorld();
    const bg = new THREE.Color(0x123456);
    world.scene.background = bg;
    const { xrm, sm } = await setup({ mode: 'mr', sm: { scene: world.scene, clearAlpha: 0.8 } });
    await flush();
    await xrm.exitXR();

    expect(world.scene.background).toBe(bg);
    expect(sm.renderer.setClearAlpha).toHaveBeenLastCalledWith(0.8);
    expect(world.apartmentObj.visible).toBe(true);
    expect(world.characterObj.parent).toBe(world.scene);
    expect(xrm._placement).toBeNull();
    expect(xrm._shadow).toBeNull();
    expect(world.poseEngine.restore).toHaveBeenLastCalledWith({ pose: { Head: [1, 2, 3] }, root: { x: 9 } });
    expect(xrm.mode).toBe('none');
  });

  it('resolves the apartment/character from the scene graph when window.slavex is absent', async () => {
    const scene = new THREE.Scene();
    const apartmentObj = new THREE.Group();
    apartmentObj.name = 'Apartment';
    const characterObj = new THREE.Group();
    characterObj.name = 'CharacterManager';
    scene.add(apartmentObj, characterObj);
    const { xrm } = await setup({ mode: 'mr', sm: { scene } });
    expect(apartmentObj.visible).toBe(false);
    expect(characterObj.parent).toBe(xrm._placement);
    await xrm.exitXR();
    expect(apartmentObj.visible).toBe(true);
  });

  it('an MR world with no character/apartment/poseEngine still enters cleanly', async () => {
    const { xrm, ok } = await setup({ mode: 'mr' });
    expect(ok).toBe(true);
    expect(xrm._placement).toBeNull();
    xrm._onSelect(0); // placement-select with no placement: harmless
    await xrm.exitXR();
  });

  it('skips hit-testing when the feature (or API) is unavailable', async () => {
    const a = await setup({ mode: 'mr', session: { enabledFeatures: [] } });
    await flush();
    expect(a.session.requestHitTestSource).not.toHaveBeenCalled();
    expect(a.xrm._anchorsSupported).toBe(false);
    await a.xrm.exitXR();

    const b = await setup({ mode: 'mr', session: { hasHitTest: false } });
    await flush();
    expect(b.xrm._hitTestSource).toBeNull();
    await b.xrm.exitXR();

    const c = await setup({ mode: 'mr', session: { enabledFeatures: ['hit-test'] } });
    await flush();
    expect(c.session.requestHitTestSource).toHaveBeenCalled();
    expect(c.xrm._anchorsSupported).toBe(false); // anchors not granted
    await c.xrm.exitXR();
  });

  it('warns when the hit-test request fails', async () => {
    const session = fakeSession();
    session.requestHitTestSource = vi.fn().mockRejectedValue(new Error('no hit test'));
    const sm = fakeSceneManager();
    stubNavigator(makeXR({ requestSession: vi.fn().mockResolvedValue(session) }));
    const xrm = new XRManager(sm);
    await xrm.enterMR();
    await flush();
    expect(warnSpy.mock.calls.some((c) => String(c[0]).includes('hit-test unavailable'))).toBe(true);
    await xrm.exitXR();
  });

  it('cancels a hit-test source that resolves after the session ended', async () => {
    let resolveSrc;
    const cancel = vi.fn();
    const session = fakeSession();
    session.requestHitTestSource = vi.fn(() => new Promise((r) => (resolveSrc = r)));
    const sm = fakeSceneManager();
    stubNavigator(makeXR({ requestSession: vi.fn().mockResolvedValue(session) }));
    const xrm = new XRManager(sm);
    await xrm.enterMR();
    await xrm.exitXR(); // mode is 'none' before the source arrives
    resolveSrc({ cancel });
    await flush();
    expect(cancel).toHaveBeenCalled();
    expect(xrm._hitTestSource).toBeNull();
  });
});

describe('MR per-frame + placement', () => {
  const IDENTITY = new THREE.Matrix4().toArray();

  function frameWith({ hits = [], anchorPose = null } = {}) {
    return {
      getHitTestResults: vi.fn(() => hits),
      getPose: vi.fn(() => anchorPose),
    };
  }

  async function mrReady() {
    const scene = new THREE.Scene();
    const characterObj = new THREE.Group();
    characterObj.name = 'CharacterManager';
    scene.add(characterObj);
    window.slavex = {
      characterManager: { object3D: characterObj },
      poseEngine: fakePoseEngine({ root: { x: 0.5, z: -0.25 } }),
      input: {},
    };
    const out = await setup({ mode: 'mr', sm: { scene } });
    await flush(); // hit-test source resolves
    // Hide the camera-locked wrist panel so controller selects fall through to
    // MR placement instead of being consumed by the menu raycast.
    out.xrm._menu.commandPanel.mesh.visible = false;
    return out;
  }

  it('first frame falls back to placing the man in front of the user', async () => {
    const { xrm, sm } = await mrReady();
    sm.camera.position.set(0, 1.6, 0);
    sm.camera.updateMatrixWorld(true);
    sm._frameCb(0.016, frameWith());
    // Default camera looks down -Z: placed 1.5m ahead, facing the user.
    expect(xrm._placement.position.z).toBeCloseTo(-1.5, 3);
    expect(xrm._needFallbackPlace).toBe(false);
  });

  it('hit-test results drive the reticle; losing them hides it', async () => {
    const { xrm, sm } = await mrReady();
    const hit = {
      getPose: vi.fn(() => ({ transform: { matrix: IDENTITY } })),
      createAnchor: vi.fn().mockResolvedValue({ anchorSpace: {} }),
    };
    sm._frameCb(0.016, frameWith({ hits: [hit] }));
    expect(xrm._reticle.visible).toBe(true);
    expect(xrm._lastHitResult).toBe(hit);

    sm._frameCb(0.016, frameWith({ hits: [] }));
    expect(xrm._reticle.visible).toBe(false);
    expect(xrm._lastHitResult).toBeNull();

    // A hit whose pose is unavailable leaves the reticle as-is.
    sm._frameCb(0.016, frameWith({ hits: [{ getPose: () => null }] }));
    expect(xrm._reticle.visible).toBe(false);
  });

  it('select places the character at the reticle and anchors it', async () => {
    const { xrm, sm } = await mrReady();
    const anchor = { anchorSpace: {} };
    const hit = {
      getPose: vi.fn(() => ({ transform: { matrix: new THREE.Matrix4().makeTranslation(1, 0, -2).toArray() } })),
      createAnchor: vi.fn().mockResolvedValue(anchor),
    };
    sm._frameCb(0.016, frameWith({ hits: [hit] }));
    xrm._onSelect(0); // no menu hit -> MR placement
    expect(xrm._placement.position.x).toBeCloseTo(1, 5);
    expect(xrm._placement.position.z).toBeCloseTo(-2, 5);
    await flush();
    expect(hit.createAnchor).toHaveBeenCalled();
    expect(xrm._anchor).toBe(anchor);

    // The anchor pose keeps the placement pinned as tracking refines.
    sm._frameCb(0.016, frameWith({ anchorPose: { transform: { position: { x: 1.1, y: 0.02, z: -2.2 } } } }));
    expect(xrm._placement.position.x).toBeCloseTo(1.1, 5);
    expect(xrm._placement.position.y).toBeCloseTo(0.02, 5);
    expect(xrm._placement.position.z).toBeCloseTo(-2.2, 5);
  });

  it('anchor creation failure leaves the placement unanchored', async () => {
    const { xrm, sm } = await mrReady();
    const hit = {
      getPose: vi.fn(() => ({ transform: { matrix: IDENTITY } })),
      createAnchor: vi.fn().mockRejectedValue(new Error('no anchors')),
    };
    sm._frameCb(0.016, frameWith({ hits: [hit] }));
    xrm._onSelect(0);
    await flush();
    expect(xrm._anchor).toBeNull();
  });

  it('an anchor promise resolving empty leaves the placement unanchored', async () => {
    const { xrm, sm } = await mrReady();
    const hit = {
      getPose: vi.fn(() => ({ transform: { matrix: IDENTITY } })),
      createAnchor: vi.fn().mockResolvedValue(undefined), // runtime gave us nothing
    };
    sm._frameCb(0.016, frameWith({ hits: [hit] }));
    xrm._onSelect(0);
    await flush();
    expect(hit.createAnchor).toHaveBeenCalled();
    expect(xrm._anchor).toBeNull();
  });

  it('without anchors support, placement never tries to anchor', async () => {
    const { xrm, sm } = await mrReady();
    xrm._anchorsSupported = false;
    const hit = {
      getPose: vi.fn(() => ({ transform: { matrix: IDENTITY } })),
      createAnchor: vi.fn(),
    };
    sm._frameCb(0.016, frameWith({ hits: [hit] }));
    xrm._onSelect(0);
    await flush();
    expect(hit.createAnchor).not.toHaveBeenCalled();
  });

  it('the contact shadow tracks the pose-engine root', async () => {
    const { xrm, sm } = await mrReady();
    sm._frameCb(0.016, frameWith());
    expect(xrm._shadow.position.x).toBeCloseTo(0.5, 5);
    expect(xrm._shadow.position.z).toBeCloseTo(-0.25, 5);
  });

  it('guards: no frame, no reference space, mode none', async () => {
    const { xrm, sm } = await mrReady();
    expect(() => sm._frameCb(0.016, null)).not.toThrow();
    sm.renderer.xr.getReferenceSpace = vi.fn(() => null);
    expect(() => sm._frameCb(0.016, frameWith())).not.toThrow();
    await xrm.exitXR();
    expect(() => sm._frameCb(0.016, frameWith())).not.toThrow(); // mode 'none'
  });

  it('a camera facing straight down still gets a sane fallback placement', async () => {
    const { xrm, sm } = await mrReady();
    sm.camera.position.set(1, 2, 3);
    sm.camera.lookAt(1, 0, 3);
    sm.camera.updateMatrixWorld(true);
    sm._frameCb(0.016, frameWith());
    expect(xrm._placement.position.x).toBeCloseTo(1, 4);
    expect(xrm._placement.position.z).toBeCloseTo(3 - 1.5, 4);
  });
});

describe('mode switching', () => {
  it('toggles vr -> mr -> vr through full session swaps', async () => {
    const { xrm, requestSession } = await setup({ mode: 'vr' });
    expect(await xrm.toggleMode()).toBe(true);
    expect(xrm.mode).toBe('mr');
    expect(await xrm.toggleMode()).toBe(true);
    expect(xrm.mode).toBe('vr');
    expect(requestSession.mock.calls.map((c) => c[0])).toEqual([
      'immersive-vr',
      'immersive-ar',
      'immersive-vr',
    ]);
    await xrm.exitXR();
  });
});

describe('in-headset actions', () => {
  it('TYPE in MR prefers the dom-overlay text entry', async () => {
    const openTextEntry = vi.fn();
    window.slavex = { input: { openTextEntry, textEntryElement: {} } };
    const { xrm } = await setup({ mode: 'mr' });
    xrm._onType();
    expect(openTextEntry).toHaveBeenCalled();
    expect(xrm._menu.keyboardVisible).toBe(false);
  });

  it('TYPE in MR without text entry (and in VR) opens the in-VR keyboard', async () => {
    window.slavex = { input: {} };
    const mr = await setup({ mode: 'mr' });
    mr.xrm._onType();
    expect(mr.xrm._menu.keyboardVisible).toBe(true);
    await mr.xrm.exitXR();

    const vr = await setup({ mode: 'vr' });
    vr.xrm._onType();
    expect(vr.xrm._menu.keyboardVisible).toBe(true);
  });

  it('voice toggle handles every input state', async () => {
    const { xrm } = await setup({ mode: 'vr' });

    window.slavex = {};
    expect(xrm._toggleVoice()).toBe(false); // no input at all

    const input = { voiceListening: false, voiceSupported: true, startVoice: vi.fn(), stopVoice: vi.fn() };
    window.slavex = { input };
    expect(xrm._toggleVoice()).toBe(true);
    expect(input.startVoice).toHaveBeenCalled();

    input.voiceListening = true;
    expect(xrm._toggleVoice()).toBe(false);
    expect(input.stopVoice).toHaveBeenCalled();

    input.voiceListening = false;
    input.voiceSupported = false;
    expect(xrm._toggleVoice()).toBe(false);

    input.voiceSupported = true;
    input.startVoice = vi.fn(() => {
      throw new Error('mic broke');
    });
    expect(xrm._toggleVoice()).toBe(false);
    expect(warnSpy.mock.calls.some((c) => String(c[0]).includes('toggle voice failed'))).toBe(true);
  });
});

describe('utilities', () => {
  it('_setLaserLength keeps a minimum visual length and toggles the cursor', async () => {
    const { xrm } = await setup({ mode: 'vr' });
    const laser = xrm._controllers[0].children.find((o) => o.userData && o.userData.line);
    xrm._setLaserLength(laser, 0.001, false);
    expect(laser.userData.line.scale.z).toBe(0.02);
    expect(laser.userData.cursor.visible).toBe(false);
    xrm._setLaserLength(laser, 2.5, true);
    expect(laser.userData.line.scale.z).toBe(2.5);
    expect(laser.userData.cursor.position.z).toBe(-2.5);
    expect(laser.userData.cursor.visible).toBe(true);
  });

  it('_disposeObject disposes geometry, materials (arrays + maps) safely', () => {
    const xrm = new XRManager(fakeSceneManager());
    const root = new THREE.Group();
    const tex = new THREE.Texture();
    const m1 = new THREE.MeshBasicMaterial({ map: tex });
    const m2 = new THREE.MeshBasicMaterial();
    const single = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), m1);
    const multi = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), [m2, new THREE.MeshBasicMaterial()]);
    root.add(single, multi, new THREE.Group());
    const geoSpy = vi.spyOn(single.geometry, 'dispose');
    const matSpy = vi.spyOn(m1, 'dispose');
    const texSpy = vi.spyOn(tex, 'dispose');
    xrm._disposeObject(root);
    expect(geoSpy).toHaveBeenCalled();
    expect(matSpy).toHaveBeenCalled();
    expect(texSpy).toHaveBeenCalled();
  });

  it('teleport marker and reticle are created once and reused', async () => {
    const { xrm } = await setup({ mode: 'vr' });
    const marker = xrm._teleportMarker;
    expect(xrm._ensureTeleportMarker()).toBe(marker);
    const reticle = xrm._ensureReticle();
    expect(xrm._ensureReticle()).toBe(reticle);
    expect(reticle.matrixAutoUpdate).toBe(false);
  });
});

describe('residue probes (defensive guards)', () => {
  it('constructs with no scene manager at all', () => {
    stubNavigator(null);
    const xrm = new XRManager();
    expect(xrm.sceneManager).toBeNull();
    expect(xrm._renderer).toBeNull();
    expect(xrm.supported).toBe(false);
  });

  it('the no-op unsubscribe from a bad onModeChange arg is callable', async () => {
    const { xrm } = await setup();
    const unsub = xrm.onModeChange(42);
    expect(() => unsub()).not.toThrow();
    xrm._setMode('none'); // same mode: early return, no listeners fired
  });

  it('controller select events route through the event listener', async () => {
    const { xrm, sm } = await setup({ mode: 'vr' });
    const spy = vi.spyOn(xrm, '_onSelect');
    xrm._controllers[1].dispatchEvent({ type: 'select' });
    expect(spy).toHaveBeenCalledWith(1); // the arrow listener dispatched it
    sm._frameCb(0.016, null); // still healthy
  });

  it('menu callbacks (switch/exit/type/voice) call back into the manager', async () => {
    window.slavex = { input: { voiceListening: true, stopVoice: vi.fn() } };
    const { xrm } = await setup({ mode: 'vr' });
    const menu = xrm._menu;
    const toggleSpy = vi.spyOn(xrm, 'toggleMode').mockResolvedValue(true);
    const exitSpy = vi.spyOn(xrm, 'exitXR').mockResolvedValue();
    const btn = (id) => menu.commandPanel._buttons.find((b) => b.id === id);

    btn('switch').onSelect();
    expect(toggleSpy).toHaveBeenCalled();
    btn('exit').onSelect();
    expect(exitSpy).toHaveBeenCalled();
    btn('type').onSelect();
    expect(menu.keyboardVisible).toBe(true);
    btn('speak').onSelect(); // onToggleVoice -> _toggleVoice (listening -> stop)
    expect(window.slavex.input.stopVoice).toHaveBeenCalled();
  });

  it('_enter backs out cleanly when the scene manager has no renderer', async () => {
    const session = fakeSession();
    stubNavigator(makeXR({ requestSession: vi.fn().mockResolvedValue(session) }));
    const xrm = new XRManager(fakeSceneManager({ renderer: false }));
    expect(await xrm.enterVR()).toBe(false); // _ensureXR threw; no renderer to disable
    expect(session.end).toHaveBeenCalled();
    expect(xrm.mode).toBe('none');
  });

  it('exitXR tolerates a mode set with no live session', async () => {
    const { xrm } = await setup({ mode: 'vr' });
    const s = xrm._session;
    xrm._session = null; // white-box: session lost but mode still vr
    await expect(xrm.exitXR()).resolves.toBeUndefined();
    xrm._session = s;
    await xrm.exitXR();
  });

  it('_onSessionEnd on a never-entered manager only resets state', () => {
    const sm = fakeSceneManager({ renderer: false });
    stubNavigator(null);
    const xrm = new XRManager(sm);
    expect(() => xrm._onSessionEnd()).not.toThrow();
    expect(sm.setXRRendering).toHaveBeenCalledWith(false);
    expect(xrm.mode).toBe('none');
  });

  it('session end tolerates an already-detached wrist panel', async () => {
    const { xrm } = await setup({ mode: 'vr' });
    const panel = xrm._menu.commandPanel.mesh;
    panel.parent.remove(panel);
    await xrm.exitXR();
    expect(panel.visible).toBe(false);
  });

  it('snap stick in the dead zone neither turns nor re-primes', async () => {
    const { xrm, sm } = await setup({ mode: 'vr' });
    connect(xrm, 1, 'right', { axes: [0, 0, 0.5, 0] }); // between release and push
    xrm._snapPrimed = true;
    const yaw = xrm._rig.rotation.y;
    sm._frameCb(0.016, null);
    expect(xrm._rig.rotation.y).toBe(yaw);
    expect(xrm._snapPrimed).toBe(true);
  });

  it('MR begin uses the scene as parent for a parentless character', async () => {
    const characterObj = new THREE.Group(); // never added to any scene
    window.slavex = { characterManager: { object3D: characterObj } };
    const { xrm, sm } = await setup({ mode: 'mr' });
    expect(xrm._charParent).toBe(sm.scene);
    await xrm.exitXR();
    expect(characterObj.parent).toBe(sm.scene);
  });

  it('a late hit-test source without cancel() is simply dropped', async () => {
    let resolveSrc;
    const session = fakeSession();
    session.requestHitTestSource = vi.fn(() => new Promise((r) => (resolveSrc = r)));
    stubNavigator(makeXR({ requestSession: vi.fn().mockResolvedValue(session) }));
    const xrm = new XRManager(fakeSceneManager());
    await xrm.enterMR();
    await xrm.exitXR();
    resolveSrc({}); // no cancel method
    await flush();
    expect(xrm._hitTestSource).toBeNull();
  });

  it('_teardownMR is idempotent on a clean manager', async () => {
    const { xrm } = await setup();
    expect(() => xrm._teardownMR()).not.toThrow();
  });

  it('placement helpers bail without a placement group', async () => {
    const { xrm } = await setup({ mode: 'mr' }); // no character -> no placement
    expect(() => xrm._placeCharacter()).not.toThrow();
    expect(() => xrm._placeInFrontFallback()).not.toThrow();
    await xrm.exitXR();
  });

  it('placement skips anchoring when the hit result cannot create anchors', async () => {
    const characterObj = new THREE.Group();
    window.slavex = { characterManager: { object3D: characterObj } };
    const { xrm } = await setup({ mode: 'mr' });
    expect(xrm._placement).toBeTruthy(); // a real placement this time
    xrm._ensureReticle();
    xrm._lastHitResult = { /* anchors granted, but no createAnchor API */ };
    expect(() => xrm._placeCharacter()).not.toThrow();
    expect(xrm._anchor).toBeNull();
    await xrm.exitXR();
  });

  it('pointer/raycast guards: no menu, missing controller, no laser, foreign mesh', async () => {
    stubNavigator(null);
    const bare = new XRManager(fakeSceneManager());
    expect(() => bare._updatePointers()).not.toThrow(); // no menu at all
    expect(bare._raycastMenu({})).toBeNull();
    expect(() => bare._onType()).not.toThrow(); // no menu -> nothing to show

    const { xrm, sm } = await setup({ mode: 'vr' });
    const ctrl0 = xrm._controllers[0];
    xrm._controllers[0] = null; // hole in the controller array
    expect(() => xrm._updatePointers()).not.toThrow();
    xrm._controllers[0] = ctrl0;

    // A controller with its laser removed still raycasts (just no beam update).
    const laser = ctrl0.children.find((o) => o.userData && o.userData.line);
    ctrl0.remove(laser);
    expect(() => xrm._updatePointers()).not.toThrow();
    ctrl0.add(laser);

    // A visible foreign mesh in the panel list yields hits without a panel ref.
    const foreign = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial());
    foreign.position.set(0, 1.5, -1);
    sm.scene.add(foreign);
    xrm._menu._panels.push({ mesh: foreign, setHoverByUV() {}, clearHover() {}, selectAtUV() {} });
    ctrl0.position.set(0, 1.5, 0);
    ctrl0.rotation.set(0, 0, 0);
    sm.scene.updateMatrixWorld(true);
    expect(xrm._raycastMenu(ctrl0)).toBeNull(); // mesh has no userData.panel
    xrm._menu._panels.pop();
  });

  it('frame handler guards: menu missing, reticle missing, rootless pose engine', async () => {
    const characterObj = new THREE.Group();
    window.slavex = { characterManager: { object3D: characterObj }, poseEngine: {} };
    const { xrm, sm } = await setup({ mode: 'mr' });
    await flush();
    const frame = { getHitTestResults: () => [], getPose: () => null };

    const menu = xrm._menu;
    xrm._menu = null;
    expect(() => sm._frameCb(0.016, frame)).not.toThrow();
    xrm._menu = menu;

    const reticle = xrm._reticle;
    xrm._reticle = null;
    expect(() => sm._frameCb(0.016, frame)).not.toThrow();
    xrm._reticle = reticle;

    // Anchor present but pose unavailable: placement stays put.
    xrm._anchor = { anchorSpace: {} };
    const pos = xrm._placement.position.clone();
    sm._frameCb(0.016, frame);
    expect(xrm._placement.position.equals(pos)).toBe(true);
    await xrm.exitXR();
  });

  it('connected events without data still bind the controller safely', async () => {
    const { xrm } = await setup({ mode: 'vr' });
    xrm._controllers[0].dispatchEvent({ type: 'connected' }); // no e.data at all
    expect(xrm._controllers[0].userData.handedness).toBeNull();
    expect(xrm._leftIndex).toBe(0); // unknown handedness hosts the panel

    xrm._onControllerConnected(1, undefined); // no event object at all
    expect(xrm._controllers[1].userData.inputSource).toBeNull();
    expect(xrm._controllers[1].userData.gamepad).toBeNull();

    expect(() => xrm._onControllerConnected(9, {})).not.toThrow(); // no controller
    expect(() => xrm._onControllerDisconnected(9)).not.toThrow();
  });
});
