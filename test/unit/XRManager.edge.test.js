// =============================================================================
// XRManager.edge.test.js — defensive guards and rarely-hit wiring: menu callback
// arrows, degraded scene managers, forced session-end states, anchor edge cases,
// and controller bookkeeping holes.
// =============================================================================
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as THREE from 'three';

vi.mock('three/addons/webxr/XRControllerModelFactory.js', () => ({
  XRControllerModelFactory: class {
    createControllerModel() {
      return new THREE.Group();
    }
  },
}));

import { XRManager } from '../../src/xr/XRManager.js';
import { fakeSceneManager, fakeSession, makeXR, stubNavigator, clearWindowApp, fakePoseEngine } from './_xrHelpers.js';

const flush = () => new Promise((r) => setTimeout(r, 0));

let warnSpy;
beforeEach(() => {
  warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  warnSpy.mockRestore();
  vi.unstubAllGlobals();
  clearWindowApp();
});

async function enterVR(smOpts = {}) {
  const session = fakeSession();
  stubNavigator(makeXR({ requestSession: vi.fn().mockResolvedValue(session) }));
  const sm = fakeSceneManager(smOpts);
  const xr = new XRManager(sm);
  await xr.enterVR();
  return { xr, sm, session };
}

describe('constructor + listener degenerates', () => {
  it('tolerates a missing scene manager (null accessors)', () => {
    stubNavigator(null);
    const xr = new XRManager(undefined);
    expect(xr.sceneManager).toBeNull();
    expect(xr._renderer).toBeNull();
    expect(xr._scene).toBeNull();
    expect(xr._camera).toBeNull();
    expect(xr._controls).toBeNull();
  });

  it('the inert unsubscribe for a non-function listener is callable', () => {
    stubNavigator(null);
    const xr = new XRManager(fakeSceneManager());
    const unsub = xr.onModeChange('not-a-function');
    expect(() => unsub()).not.toThrow();
  });
});

describe('menu callback arrows route into the manager', () => {
  it('switch/exit/type/voice buttons call through to the XR actions', async () => {
    const { xr } = await enterVR();
    const toggle = vi.spyOn(xr, 'toggleMode').mockResolvedValue(false);
    const exit = vi.spyOn(xr, 'exitXR').mockResolvedValue(undefined);
    const type = vi.spyOn(xr, '_onType').mockImplementation(() => {});
    const voice = vi.spyOn(xr, '_toggleVoice').mockReturnValue(true);

    const byId = (id) => xr._menu.commandPanel._buttons.find((b) => b.id === id);
    byId('switch').onSelect();
    byId('exit').onSelect();
    byId('type').onSelect();
    byId('speak').onSelect();

    expect(toggle).toHaveBeenCalledTimes(1);
    expect(exit).toHaveBeenCalledTimes(1);
    expect(type).toHaveBeenCalledTimes(1);
    expect(voice).toHaveBeenCalledTimes(1);
  });
});

describe('degraded entry/exit states', () => {
  it('aborts entry cleanly when the renderer is missing (no xr namespace)', async () => {
    const session = fakeSession();
    stubNavigator(makeXR({ requestSession: vi.fn().mockResolvedValue(session) }));
    const sm = fakeSceneManager({ renderer: false });
    const xr = new XRManager(sm);
    expect(await xr.enterVR()).toBe(false); // _ensureXR threw; cleanup skipped null renderer
    expect(session.end).toHaveBeenCalled();
    expect(xr.mode).toBe('none');
  });

  it('exitXR resolves when a mode is set but the session is already gone', async () => {
    const { xr } = await enterVR();
    xr._session = null; // device already dropped it
    await expect(xr.exitXR()).resolves.toBeUndefined();
    expect(xr.mode).toBe('vr'); // no end event ever fired
  });

  it('_onSessionEnd handles a never-entered manager (all guards falsy)', () => {
    stubNavigator(null);
    const sm = fakeSceneManager({ renderer: false, controls: null });
    const xr = new XRManager(sm);
    expect(() => xr._onSessionEnd()).not.toThrow();
    expect(xr.mode).toBe('none');
    expect(sm.setXRRendering).toHaveBeenCalledWith(false);
  });

  it('_onSessionEnd detaches an unparented menu panel without crashing', () => {
    stubNavigator(null);
    const sm = fakeSceneManager();
    const xr = new XRManager(sm);
    xr._ensureMenu(); // panel exists but was never attached anywhere
    expect(() => xr._onSessionEnd()).not.toThrow();
    expect(xr._menu.commandPanel.mesh.visible).toBe(false);
  });
});

describe('locomotion dead zone', () => {
  it('a half-pushed right stick neither snaps nor re-arms', async () => {
    const { xr, sm } = await enterVR();
    xr._controllers[1].dispatchEvent({
      type: 'connected',
      data: { handedness: 'right', gamepad: { axes: [0, 0, 0.5, 0] } },
    });
    const yaw = xr._rig.rotation.y;
    xr._snapPrimed = true; // previously snapped
    sm._frameCb(0.016, null);
    expect(xr._rig.rotation.y).toBe(yaw); // no new snap
    expect(xr._snapPrimed).toBe(true); // 0.5 > SNAP_RELEASE: not re-armed
  });
});

describe('MR edge handles', () => {
  it('adopts the scene as the character parent when the object is unparented', async () => {
    const session = fakeSession();
    stubNavigator(makeXR({ requestSession: vi.fn().mockResolvedValue(session) }));
    const sm = fakeSceneManager();
    const characterObj = new THREE.Group(); // never added to a scene
    window.slavex = { characterManager: { object3D: characterObj } };
    const xr = new XRManager(sm);
    await xr.enterMR();
    expect(xr._charParent).toBe(sm.scene);
    await xr.exitXR();
    expect(characterObj.parent).toBe(sm.scene);
  });

  it('drops a late hit-test source without a cancel method', async () => {
    let resolveSource;
    const session = fakeSession();
    session.requestHitTestSource = vi.fn(() => new Promise((r) => (resolveSource = r)));
    stubNavigator(makeXR({ requestSession: vi.fn().mockResolvedValue(session) }));
    const xr = new XRManager(fakeSceneManager());
    await xr.enterMR();
    await xr.exitXR();
    resolveSource(null); // no cancel to call
    await flush();
    expect(xr._hitTestSource).toBeNull();
  });

  it('_teardownMR on a fresh manager is a global no-op', () => {
    stubNavigator(null);
    const sm = fakeSceneManager();
    const xr = new XRManager(sm);
    expect(() => xr._teardownMR()).not.toThrow();
    expect(sm.renderer.setClearAlpha).not.toHaveBeenCalled();
    expect(sm.scene.background).toBeNull(); // untouched (was null)
  });

  it('nullifies the anchor when createAnchor resolves empty', async () => {
    const session = fakeSession();
    stubNavigator(makeXR({ requestSession: vi.fn().mockResolvedValue(session) }));
    const sm = fakeSceneManager();
    const characterObj = new THREE.Group();
    sm.scene.add(characterObj);
    window.slavex = { characterManager: { object3D: characterObj } };
    const xr = new XRManager(sm);
    await xr.enterMR();
    await flush();
    const hit = {
      getPose: vi.fn(() => ({ transform: { matrix: new THREE.Matrix4().toArray() } })),
      createAnchor: vi.fn().mockResolvedValue(undefined),
    };
    sm._frameCb(0.016, { getHitTestResults: vi.fn(() => [hit]), getPose: vi.fn() });
    xr._placeCharacter();
    await flush();
    expect(xr._anchor).toBeNull();
  });

  it('_ensureReticle returns the existing reticle on re-entry', async () => {
    const session = fakeSession();
    stubNavigator(makeXR({ requestSession: vi.fn().mockResolvedValue(session) }));
    const xr = new XRManager(fakeSceneManager());
    await xr.enterMR();
    const reticle = xr._reticle;
    expect(xr._ensureReticle()).toBe(reticle);
  });

  it('frames without a hit-test source skip the reticle update', async () => {
    const session = fakeSession({ hasHitTest: false });
    stubNavigator(makeXR({ requestSession: vi.fn().mockResolvedValue(session) }));
    const sm = fakeSceneManager();
    const xr = new XRManager(sm);
    await xr.enterMR();
    const frame = { getHitTestResults: vi.fn(), getPose: vi.fn() };
    sm._frameCb(0.016, frame);
    expect(frame.getHitTestResults).not.toHaveBeenCalled();
    expect(xr._reticle.visible).toBe(false);
  });

  it('skips the shadow update without a pose engine (or without its root)', async () => {
    const session = fakeSession();
    stubNavigator(makeXR({ requestSession: vi.fn().mockResolvedValue(session) }));
    const sm = fakeSceneManager();
    const characterObj = new THREE.Group();
    sm.scene.add(characterObj);
    window.slavex = { characterManager: { object3D: characterObj }, poseEngine: fakePoseEngine({}) };
    const xr = new XRManager(sm);
    await xr.enterMR();
    const before = xr._shadow.position.clone();
    sm._frameCb(0.016, { getHitTestResults: vi.fn(() => []), getPose: vi.fn() });
    expect(xr._shadow.position.equals(before)).toBe(true);
  });
});

describe('controller + raycast bookkeeping holes', () => {
  it('connected/disconnected on a missing controller slot are no-ops', async () => {
    const { xr } = await enterVR();
    xr._controllers[0] = null;
    expect(() => xr._onControllerConnected(0, { data: { handedness: 'left' } })).not.toThrow();
    expect(() => xr._onControllerDisconnected(0)).not.toThrow();
  });

  it('a connected call without an event still null-fills the input source', async () => {
    const { xr } = await enterVR();
    xr._onControllerConnected(0, undefined);
    expect(xr._controllers[0].userData.inputSource).toBeNull();
    expect(xr._controllers[0].userData.handedness).toBeNull();
  });

  it('a menu hit without a panel back-reference resolves to null', async () => {
    const { xr, sm } = await enterVR();
    xr._rig.position.set(0, 0, 0);
    xr._rig.rotation.set(0, 0, 0);
    const panel = xr._menu.commandPanel.mesh;
    sm.scene.add(panel);
    panel.position.set(0, 1.5, -1);
    panel.rotation.set(0, 0, 0);
    panel.scale.setScalar(1);
    panel.updateMatrixWorld(true);
    const c = xr._controllers[0];
    c.position.set(0.01, 1.5, 0);
    c.rotation.set(0, 0, 0);
    c.updateMatrixWorld(true);
    const saved = panel.userData.panel;
    panel.userData.panel = null; // sever the back-reference
    try {
      expect(xr._raycastMenu(c)).toBeNull();
    } finally {
      panel.userData.panel = saved;
    }
  });

  it('_onFrame and _onType tolerate a missing menu', async () => {
    const { xr, sm } = await enterVR();
    xr._menu = null;
    expect(() => sm._frameCb(0.016, null)).not.toThrow();
    expect(() => xr._onType()).not.toThrow();
  });
});
