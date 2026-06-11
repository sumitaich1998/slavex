// =============================================================================
// XRManager.vr.test.js — controllers, lasers, menu raycasts, teleport + snap-turn
// locomotion, and the in-headset UI actions. The controller-model factory is
// mocked so no profile fetching can ever occur.
// =============================================================================
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as THREE from 'three';

vi.mock('three/addons/webxr/XRControllerModelFactory.js', () => ({
  XRControllerModelFactory: class {
    createControllerModel() {
      const g = new THREE.Group();
      g.name = 'controllerModel';
      return g;
    }
  },
}));

import { XRManager } from '../../src/xr/XRManager.js';
import { fakeSceneManager, fakeSession, makeXR, stubNavigator, clearWindowApp, fakePoseEngine } from './_xrHelpers.js';

let warnSpy;
let sm;
let xr;
let session;

async function enterVR(opts = {}) {
  session = fakeSession(opts.session || {});
  stubNavigator(makeXR({ requestSession: vi.fn().mockResolvedValue(session) }));
  sm = fakeSceneManager(opts.sm || {});
  xr = new XRManager(sm);
  await xr.enterVR();
  return xr;
}

/** Wire a controller as connected with a given handedness + gamepad. */
function connect(i, handedness, gamepad = null) {
  xr._controllers[i].dispatchEvent({
    type: 'connected',
    data: { handedness, gamepad, profiles: [] },
  });
}

/** Zero the player rig so controller-local poses equal world poses. */
function zeroRig() {
  xr._rig.position.set(0, 0, 0);
  xr._rig.rotation.set(0, 0, 0);
  xr._rig.updateMatrixWorld(true);
}

const stick = (x, y) => ({ axes: [0, 0, x, y] });

beforeEach(() => {
  warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  warnSpy.mockRestore();
  vi.unstubAllGlobals();
  clearWindowApp();
});

describe('controller connection + menu attachment', () => {
  it('binds left/right indices and mounts the wrist panel on the left grip', async () => {
    await enterVR();
    connect(0, 'left');
    connect(1, 'right');
    expect(xr._leftIndex).toBe(0);
    expect(xr._rightIndex).toBe(1);
    const panel = xr._menu.commandPanel.mesh;
    expect(panel.parent).toBe(xr._grips[0]);
    expect(panel.visible).toBe(true);
  });

  it('adds the (mocked) controller model to each grip', async () => {
    await enterVR();
    expect(xr._grips[0].children.some((c) => c.name === 'controllerModel')).toBe(true);
  });

  it('gives the panel a home on an unknown-handedness controller', async () => {
    await enterVR();
    connect(1, undefined);
    expect(xr._leftIndex).toBe(1);
    expect(xr._menu.commandPanel.mesh.parent).toBe(xr._grips[1]);
  });

  it('keeps an unknown-handedness controller secondary when a left already exists', async () => {
    await enterVR();
    connect(0, 'left');
    connect(1, undefined);
    expect(xr._leftIndex).toBe(0);
    expect(xr._rightIndex).toBeNull();
  });

  it('falls back to a head-locked panel when the left controller disconnects', async () => {
    await enterVR();
    connect(0, 'left');
    connect(1, 'right');
    xr._controllers[0].dispatchEvent({ type: 'disconnected' });
    expect(xr._leftIndex).toBeNull();
    expect(xr._menu.commandPanel.mesh.parent).toBe(sm.camera);
    xr._controllers[1].dispatchEvent({ type: 'disconnected' });
    expect(xr._rightIndex).toBeNull();
  });

  it('a connected event without data still registers safely', async () => {
    await enterVR();
    expect(() => xr._controllers[0].dispatchEvent({ type: 'connected' })).not.toThrow();
    expect(xr._controllers[0].userData.handedness).toBeNull();
  });

  it('disconnecting an unregistered controller is harmless', async () => {
    await enterVR();
    expect(() => xr._controllers[1].dispatchEvent({ type: 'disconnected' })).not.toThrow();
  });
});

describe('locomotion: teleport', () => {
  it('aims with the left stick pushed forward and teleports on release', async () => {
    await enterVR();
    zeroRig();
    const gp = stick(0, -1);
    connect(0, 'left', gp);
    // Aim the left controller's -Z ray at the floor ~2m ahead. (Object3D.lookAt
    // points +Z at the target, so look at the mirror point to fire -Z downward.)
    const c = xr._controllers[0];
    c.position.set(2, 1.5, 2);
    c.lookAt(1, 3, 1); // -Z now points toward (3, 0, 3)
    c.updateMatrixWorld(true);

    sm._frameCb(0.016, null); // one VR frame: aiming
    expect(xr._aiming).toBe(true);
    expect(xr._teleportMarker.visible).toBe(true);
    const target = { ...xr._teleportTarget };

    gp.axes[3] = 0; // release the stick
    sm._frameCb(0.016, null);
    expect(xr._aiming).toBe(false);
    expect(xr._teleportMarker.visible).toBe(false);
    // The rig moved so the HEAD lands on the target.
    const head = sm.camera.getWorldPosition(new THREE.Vector3());
    expect(head.x).toBeCloseTo(target.x, 5);
    expect(head.z).toBeCloseTo(target.z, 5);
  });

  it('hides the marker while aiming at the sky (no floor hit)', async () => {
    await enterVR();
    zeroRig();
    const gp = stick(0, -1);
    connect(0, 'left', gp);
    const c = xr._controllers[0];
    c.position.set(0, 1.5, 0);
    c.lookAt(0, -2, 1); // +Z down-back => the -Z ray points UP
    c.updateMatrixWorld(true);
    sm._frameCb(0.016, null);
    expect(xr._teleportMarker.visible).toBe(false);
    expect(xr._teleportTarget).toBeNull();
    gp.axes[3] = 0;
    sm._frameCb(0.016, null); // release without a target: no teleport
    expect(xr._rig.position.x).toBeCloseTo(0, 5); // rig untouched
  });

  it('clamps the teleport target into the apartment walkable bounds', async () => {
    await enterVR();
    zeroRig();
    window.slavex = { apartment: { walkableBounds: { minX: -1, maxX: 1, minZ: -1, maxZ: 1 } } };
    const gp = stick(0, -1);
    connect(0, 'left', gp);
    const c = xr._controllers[0];
    c.position.set(0, 1.5, 0);
    c.lookAt(-50, 3, -50); // -Z ray points far outside the bounds
    c.updateMatrixWorld(true);
    sm._frameCb(0.016, null);
    expect(xr._teleportTarget.x).toBeLessThanOrEqual(0.7);
    expect(xr._teleportTarget.z).toBeLessThanOrEqual(0.7);
  });

  it('uses the fallback bounds without an apartment', async () => {
    await enterVR();
    const b = xr._teleBounds();
    expect(b.minX).toBeCloseTo(-5.3, 10);
    expect(b.maxX).toBeCloseTo(5.3, 10);
    expect(b.minZ).toBeCloseTo(-3.9, 10);
    expect(b.maxZ).toBeCloseTo(3.9, 10);
  });

  it('skips locomotion entirely with no controllers connected', async () => {
    await enterVR();
    expect(() => sm._frameCb(0.016, null)).not.toThrow();
    expect(xr._aiming).toBe(false);
  });

  it('_rayFloorPoint rejects a ray pointing at/above the horizon and t<=0', async () => {
    await enterVR();
    xr._raycaster.ray.origin.set(0, 1.5, 0);
    xr._raycaster.ray.direction.set(0, 0, -1); // level -> dir.y >= -1e-4
    expect(xr._rayFloorPoint()).toBeNull();
    xr._raycaster.ray.origin.set(0, -1, 0); // below the floor, pointing down
    xr._raycaster.ray.direction.set(0, -1, 0);
    expect(xr._rayFloorPoint()).toBeNull(); // t <= 0
  });
});

describe('locomotion: snap turn', () => {
  it('snap-turns once per stick flick and re-arms below the release threshold', async () => {
    await enterVR();
    const gp = stick(1, 0); // full right
    connect(1, 'right', gp);
    const yaw0 = xr._rig.rotation.y;
    sm._frameCb(0.016, null);
    expect(xr._rig.rotation.y).toBeCloseTo(yaw0 - (30 * Math.PI) / 180, 6);
    sm._frameCb(0.016, null); // still held: no double turn
    expect(xr._rig.rotation.y).toBeCloseTo(yaw0 - (30 * Math.PI) / 180, 6);
    gp.axes[2] = 0; // release
    sm._frameCb(0.016, null);
    gp.axes[2] = -1; // flick left
    sm._frameCb(0.016, null);
    expect(xr._rig.rotation.y).toBeCloseTo(yaw0, 6);
  });

  it('rotates about the head so the view turns without translating', async () => {
    await enterVR();
    const gp = stick(1, 0);
    connect(1, 'right', gp);
    sm.camera.position.set(0.3, 1.6, 0.1); // head offset inside the rig
    const headBefore = sm.camera.getWorldPosition(new THREE.Vector3());
    sm._frameCb(0.016, null);
    const headAfter = sm.camera.getWorldPosition(new THREE.Vector3());
    expect(headAfter.x).toBeCloseTo(headBefore.x, 6);
    expect(headAfter.z).toBeCloseTo(headBefore.z, 6);
  });

  it('reads touchpad axes when the gamepad has fewer than 4', async () => {
    await enterVR();
    connect(1, 'right', { axes: [0.9, 0] }); // 2-axis pad
    const yaw0 = xr._rig.rotation.y;
    sm._frameCb(0.016, null);
    expect(xr._rig.rotation.y).not.toBeCloseTo(yaw0, 6);
  });

  it('treats a gamepad without axes as centered', async () => {
    await enterVR();
    connect(1, 'right', {}); // no axes at all
    expect(() => sm._frameCb(0.016, null)).not.toThrow();
    expect(xr._stick(null)).toEqual({ x: 0, y: 0 });
    expect(xr._stick({ axes: [undefined, undefined] })).toEqual({ x: 0, y: 0 });
  });
});

describe('menu raycasting + select/squeeze', () => {
  /** Point a controller straight at the center of the wrist panel. */
  function aimAtPanel(i) {
    zeroRig();
    const panel = xr._menu.commandPanel.mesh;
    // Detach the panel into the scene at a known spot for a clean ray.
    sm.scene.add(panel);
    panel.position.set(0, 1.5, -1);
    panel.rotation.set(0, 0, 0);
    panel.scale.setScalar(1);
    panel.updateMatrixWorld(true);
    const c = xr._controllers[i];
    // Slightly off-center: the exact panel center lands in the gutter between
    // the two button columns (no button there).
    c.position.set(0.01, 1.5, 0);
    c.rotation.set(0, 0, 0); // -Z forward hits the panel face
    c.updateMatrixWorld(true);
  }

  it('hovers the panel under the laser and fires its button on select', async () => {
    await enterVR();
    connect(0, 'left');
    aimAtPanel(0);
    sm._frameCb(0.016, null); // pointer update -> hover + laser length
    const laser = xr._controllers[0].children.find((o) => o.name === 'laser');
    expect(laser.userData.cursor.visible).toBe(true);
    expect(laser.userData.line.scale.z).toBeCloseTo(1, 3);
    expect(xr._menu.commandPanel._hover).toBeGreaterThanOrEqual(0);

    const spy = vi.spyOn(xr._menu.commandPanel, 'selectAtUV');
    xr._controllers[0].dispatchEvent({ type: 'select' });
    expect(spy).toHaveBeenCalled();
  });

  it('clears hover and retracts the cursor when nothing is hit', async () => {
    await enterVR();
    connect(0, 'left');
    const c = xr._controllers[0];
    c.position.set(0, 1.5, 0);
    c.lookAt(0, 5, 1); // away from any panel
    c.updateMatrixWorld(true);
    sm._frameCb(0.016, null);
    const laser = c.children.find((o) => o.name === 'laser');
    expect(laser.userData.cursor.visible).toBe(false);
    expect(xr._menu.commandPanel._hover).toBe(-1);
  });

  it('select away from the menu does nothing in VR (no MR placement)', async () => {
    await enterVR();
    connect(0, 'left');
    const c = xr._controllers[0];
    c.lookAt(0, 5, 1);
    c.updateMatrixWorld(true);
    expect(() => c.dispatchEvent({ type: 'select' })).not.toThrow();
  });

  it('select on an unregistered controller index is harmless', async () => {
    await enterVR();
    xr._controllers[0] = null;
    expect(() => xr._onSelect(0)).not.toThrow();
  });

  it('squeeze toggles the wrist panel visibility', async () => {
    await enterVR();
    const panel = xr._menu.commandPanel.mesh;
    expect(panel.visible).toBe(true);
    xr._controllers[0].dispatchEvent({ type: 'squeezestart' });
    expect(panel.visible).toBe(false);
    xr._controllers[1].dispatchEvent({ type: 'squeezestart' });
    expect(panel.visible).toBe(true);
  });

  it('squeeze before any menu exists is harmless', () => {
    stubNavigator(null);
    const lone = new XRManager(fakeSceneManager());
    expect(() => lone._onSqueeze(0)).not.toThrow();
  });

  it('_raycastMenu returns null with no menu or no visible panels', async () => {
    await enterVR();
    const c = xr._controllers[0];
    xr._menu.commandPanel.mesh.visible = false;
    expect(xr._raycastMenu(c)).toBeNull();
    const menu = xr._menu;
    xr._menu = null;
    expect(xr._raycastMenu(c)).toBeNull();
    expect(() => xr._updatePointers()).not.toThrow(); // early return
    xr._menu = menu;
  });

  it('_onFrame does nothing once the mode is none', async () => {
    await enterVR();
    await xr.exitXR();
    expect(() => sm._frameCb(0.016, null)).not.toThrow();
  });

  it('skips missing controller slots while updating pointers', async () => {
    await enterVR();
    xr._controllers[1] = null;
    expect(() => sm._frameCb(0.016, null)).not.toThrow();
  });
});

describe('in-headset UI actions', () => {
  it('Type opens the in-VR keyboard in VR mode', async () => {
    await enterVR();
    const spy = vi.spyOn(xr._menu, 'showKeyboard');
    xr._onType();
    expect(spy).toHaveBeenCalledWith(sm.scene, sm.camera);
  });

  it('toggle voice starts, stops, and reports unsupported correctly', async () => {
    await enterVR();
    const input = {
      voiceListening: false,
      voiceSupported: true,
      startVoice: vi.fn(),
      stopVoice: vi.fn(),
    };
    window.slavex = { input };
    expect(xr._toggleVoice()).toBe(true);
    expect(input.startVoice).toHaveBeenCalled();

    input.voiceListening = true;
    expect(xr._toggleVoice()).toBe(false);
    expect(input.stopVoice).toHaveBeenCalled();

    input.voiceListening = false;
    input.voiceSupported = false;
    expect(xr._toggleVoice()).toBe(false);
    expect(warnSpy).toHaveBeenCalledWith('[XRManager] voice not supported in this headset browser.');
  });

  it('toggle voice is false without an input and survives a throwing one', async () => {
    await enterVR();
    expect(xr._toggleVoice()).toBe(false);
    window.slavex = {
      input: {
        voiceListening: false,
        voiceSupported: true,
        startVoice: () => {
          throw new Error('mic exploded');
        },
      },
    };
    expect(xr._toggleVoice()).toBe(false);
    expect(warnSpy).toHaveBeenCalledWith('[XRManager] toggle voice failed:', expect.any(Error));
  });
});

describe('laser helpers + disposal', () => {
  it('_setLaserLength clamps tiny distances', async () => {
    await enterVR();
    const laser = xr._controllers[0].children.find((o) => o.name === 'laser');
    xr._setLaserLength(laser, 0.001, false);
    expect(laser.userData.line.scale.z).toBe(0.02);
    expect(laser.userData.cursor.visible).toBe(false);
  });

  it('_disposeObject disposes geometry + single and array materials + maps', async () => {
    await enterVR();
    const root = new THREE.Group();
    const tex = { dispose: vi.fn() };
    const single = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial()
    );
    single.material.map = tex;
    const multi = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), [
      new THREE.MeshBasicMaterial(),
      new THREE.MeshBasicMaterial(),
    ]);
    const bare = new THREE.Group(); // no geometry/material
    root.add(single, multi, bare);
    const gSpy = vi.spyOn(single.geometry, 'dispose');
    const mSpy = vi.spyOn(single.material, 'dispose');
    const m2Spy = vi.spyOn(multi.material[1], 'dispose');
    xr._disposeObject(root);
    expect(gSpy).toHaveBeenCalled();
    expect(mSpy).toHaveBeenCalled();
    expect(m2Spy).toHaveBeenCalled();
    expect(tex.dispose).toHaveBeenCalled();
  });
});
