// =============================================================================
// XRManager.mr.test.js — passthrough MR: see-through setup, character placement
// group + contact shadow, hit-test reticle, anchors, fallback placement, the
// dom-overlay text entry, and full teardown restoration.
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

let warnSpy;
beforeEach(() => {
  warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  warnSpy.mockRestore();
  vi.unstubAllGlobals();
  clearWindowApp();
});

/** Stand up a full MR environment: apartment + character + poseEngine + input. */
function appHandles({ poseEngine, input } = {}) {
  const apartmentObj = new THREE.Group();
  apartmentObj.name = 'Apartment';
  const characterObj = new THREE.Group();
  characterObj.name = 'CharacterManager';
  const sm = fakeSceneManager();
  sm.scene.add(apartmentObj);
  sm.scene.add(characterObj);
  window.slavex = {
    apartment: { object3D: apartmentObj },
    characterManager: { object3D: characterObj },
    poseEngine:
      poseEngine !== undefined
        ? poseEngine
        : fakePoseEngine({
            root: { x: 0.3, z: -0.2 },
            serialize: vi.fn(() => ({ saved: true })),
            restore: vi.fn(),
          }),
    input: input !== undefined ? input : null,
  };
  return { sm, apartmentObj, characterObj };
}

const flush = () => new Promise((r) => setTimeout(r, 0));

async function enterMR({ session: sessionOpts = {}, handles = {} } = {}) {
  const session = fakeSession(sessionOpts);
  const requestSession = vi.fn().mockResolvedValue(session);
  stubNavigator(makeXR({ requestSession }));
  const { sm, apartmentObj, characterObj } = appHandles(handles);
  const xr = new XRManager(sm);
  await xr.enterMR();
  await flush(); // settle the async viewer-space -> hit-test source chain
  return { xr, sm, session, apartmentObj, characterObj, requestSession };
}

describe('entering MR', () => {
  it('requests immersive-ar with the dom-overlay root and hides the apartment', async () => {
    const input = { textEntryElement: document.createElement('div'), openTextEntry: vi.fn() };
    const { xr, sm, apartmentObj, requestSession } = await enterMR({ handles: { input } });
    expect(requestSession).toHaveBeenCalledWith('immersive-ar', expect.objectContaining({
      requiredFeatures: ['local-floor'],
      domOverlay: { root: document.body },
    }));
    expect(xr.mode).toBe('mr');
    expect(apartmentObj.visible).toBe(false);
    expect(sm.scene.background).toBeNull();
    expect(sm.renderer.setClearAlpha).toHaveBeenCalledWith(0);
  });

  it('moves the character under a placement group with a contact shadow', async () => {
    const { xr, sm, characterObj } = await enterMR();
    expect(xr._placement).toBeTruthy();
    expect(characterObj.parent).toBe(xr._placement);
    expect(xr._shadow.name).toBe('xrContactShadow');
    expect(xr._placement.children).toContain(xr._shadow);
    expect(sm.scene.children).toContain(xr._placement);
  });

  it('snapshots and resets the pose engine to a clean stand', async () => {
    const pe = fakePoseEngine({ root: { x: 1, z: 1 }, serialize: vi.fn(() => ({ pose: 'snap' })), restore: vi.fn() });
    const { xr } = await enterMR({ handles: { poseEngine: pe } });
    expect(pe.serialize).toHaveBeenCalled();
    expect(pe.restore).toHaveBeenCalledWith({ root: { x: 0, y: 0, z: 0, faceDeg: 0 }, pose: {} });
    expect(xr._poseSnapshot).toEqual({ pose: 'snap' });
  });

  it('requests a viewer-space hit-test source when the feature is available', async () => {
    const hitSource = { cancel: vi.fn() };
    const { xr, session } = await enterMR({ session: { hitSource } });
    expect(session.requestHitTestSource).toHaveBeenCalled();
    expect(xr._hitTestSource).toBe(hitSource);
  });

  it('cancels a hit-test source that arrives after leaving MR', async () => {
    let resolveSource;
    const pending = new Promise((r) => {
      resolveSource = r;
    });
    const session = fakeSession();
    session.requestHitTestSource = vi.fn(() => pending);
    stubNavigator(makeXR({ requestSession: vi.fn().mockResolvedValue(session) }));
    const { sm } = appHandles();
    const xr = new XRManager(sm);
    await xr.enterMR();
    await xr.exitXR(); // leave before the source resolves
    const late = { cancel: vi.fn() };
    resolveSource(late);
    await flush();
    expect(late.cancel).toHaveBeenCalled();
    expect(xr._hitTestSource).toBeNull();
  });

  it('warns when the hit-test request fails', async () => {
    const session = fakeSession();
    session.requestHitTestSource = vi.fn().mockRejectedValue(new Error('no hit test'));
    stubNavigator(makeXR({ requestSession: vi.fn().mockResolvedValue(session) }));
    const { sm } = appHandles();
    const xr = new XRManager(sm);
    await xr.enterMR();
    await flush();
    expect(warnSpy).toHaveBeenCalledWith('[XRManager] hit-test unavailable:', expect.any(Error));
  });

  it('skips hit-testing when enabledFeatures excludes it', async () => {
    const { session } = await enterMR({ session: { enabledFeatures: ['local-floor', 'anchors'] } });
    expect(session.requestHitTestSource).not.toHaveBeenCalled();
  });

  it('skips hit-testing when the session lacks requestHitTestSource', async () => {
    const { xr } = await enterMR({ session: { hasHitTest: false } });
    expect(xr._hitTestSource).toBeNull();
  });

  it('derives anchor support from enabledFeatures', async () => {
    const { xr } = await enterMR({ session: { enabledFeatures: ['local-floor', 'hit-test'] } });
    expect(xr._anchorsSupported).toBe(false);
  });

  it('enters MR even with no apartment/character/poseEngine handles at all', async () => {
    const session = fakeSession();
    stubNavigator(makeXR({ requestSession: vi.fn().mockResolvedValue(session) }));
    const sm = fakeSceneManager(); // nothing named in the scene, no window.slavex
    const xr = new XRManager(sm);
    expect(await xr.enterMR()).toBe(true);
    expect(xr._placement).toBeNull();
    expect(xr._shadow).toBeNull();
  });
});

describe('per-frame MR updates', () => {
  function fakeHitResult(matrix = new THREE.Matrix4().makeTranslation(1, 0, -2)) {
    return {
      getPose: vi.fn(() => ({ transform: { matrix: matrix.toArray() } })),
      createAnchor: vi.fn().mockResolvedValue({ anchorSpace: { id: 'space' } }),
    };
  }

  it('skips the frame without an XRFrame or reference space', async () => {
    const { xr, sm } = await enterMR();
    expect(() => sm._frameCb(0.016, null)).not.toThrow();
    sm.renderer.xr.getReferenceSpace = vi.fn(() => null);
    expect(() => sm._frameCb(0.016, { getHitTestResults: () => [] })).not.toThrow();
  });

  it('places the character in front of the user on the first frame', async () => {
    const { xr, sm } = await enterMR();
    sm.camera.position.set(0, 1.6, 0);
    sm.camera.lookAt(0, 1.6, -5); // facing -Z
    sm.camera.updateMatrixWorld(true);
    const frame = { getHitTestResults: vi.fn(() => []), getPose: vi.fn() };
    sm._frameCb(0.016, frame);
    expect(xr._needFallbackPlace).toBe(false);
    expect(xr._placement.position.z).toBeCloseTo(-1.5, 4);
    // Faces back toward the camera.
    expect(Math.abs(xr._placement.rotation.y)).toBeLessThan(0.01);
  });

  it('fallback placement handles a straight-down camera (degenerate forward)', async () => {
    const { xr, sm } = await enterMR();
    sm.camera.position.set(0, 2, 0);
    sm.camera.lookAt(0, 0, 0); // straight down
    sm.camera.updateMatrixWorld(true);
    sm._frameCb(0.016, { getHitTestResults: vi.fn(() => []), getPose: vi.fn() });
    expect(xr._placement.position.z).toBeCloseTo(-1.5, 4);
  });

  it('shows the reticle on a hit and hides it when the surface is lost', async () => {
    const { xr, sm } = await enterMR();
    const hit = fakeHitResult();
    const frame = { getHitTestResults: vi.fn(() => [hit]), getPose: vi.fn() };
    sm._frameCb(0.016, frame);
    expect(xr._reticle.visible).toBe(true);
    expect(xr._lastHitResult).toBe(hit);
    expect(xr._reticle.matrix.elements[12]).toBeCloseTo(1, 5); // x from the pose

    frame.getHitTestResults = vi.fn(() => []);
    sm._frameCb(0.016, frame);
    expect(xr._reticle.visible).toBe(false);
    expect(xr._lastHitResult).toBeNull();
  });

  it('keeps the reticle hidden when the hit pose is unavailable', async () => {
    const { xr, sm } = await enterMR();
    const hit = { getPose: vi.fn(() => null) };
    sm._frameCb(0.016, { getHitTestResults: vi.fn(() => [hit]), getPose: vi.fn() });
    expect(xr._reticle.visible).toBe(false);
  });

  it('tracks an established anchor pose and the shadow follows the body root', async () => {
    const pe = fakePoseEngine({ root: { x: 0.4, z: -0.6 } });
    const { xr, sm } = await enterMR({ handles: { poseEngine: pe } });
    xr._anchor = { anchorSpace: { id: 's' } };
    const frame = {
      getHitTestResults: vi.fn(() => []),
      getPose: vi.fn(() => ({ transform: { position: { x: 2, y: 0.1, z: -3 } } })),
    };
    sm._frameCb(0.016, frame);
    expect(frame.getPose).toHaveBeenCalledWith(xr._anchor.anchorSpace, expect.anything());
    expect(xr._placement.position.x).toBeCloseTo(2, 5);
    expect(xr._placement.position.y).toBeCloseTo(0.1, 5);
    expect(xr._shadow.position.x).toBeCloseTo(0.4, 5);
    expect(xr._shadow.position.z).toBeCloseTo(-0.6, 5);
  });

  it('ignores an anchor whose pose is not available this frame', async () => {
    const { xr, sm } = await enterMR();
    xr._anchor = { anchorSpace: { id: 's' } };
    const before = xr._placement.position.clone();
    sm._frameCb(0.016, { getHitTestResults: vi.fn(() => []), getPose: vi.fn(() => null) });
    sm._frameCb(0.016, { getHitTestResults: vi.fn(() => []), getPose: vi.fn(() => null) });
    expect(xr._placement.position.x).toBe(before.x);
  });
});

describe('placement via select', () => {
  function frameWithHit(xr, sm, matrix) {
    const hit = {
      getPose: vi.fn(() => ({ transform: { matrix: matrix.toArray() } })),
      createAnchor: vi.fn().mockResolvedValue({ anchorSpace: {} }),
    };
    sm._frameCb(0.016, { getHitTestResults: vi.fn(() => [hit]), getPose: vi.fn() });
    return hit;
  }

  it('select with a visible reticle places the man there facing the user', async () => {
    const { xr, sm } = await enterMR();
    sm.camera.position.set(0, 1.6, 2);
    sm.camera.updateMatrixWorld(true);
    const hit = frameWithHit(xr, sm, new THREE.Matrix4().makeTranslation(1, 0, -1));
    xr._onSelect(0);
    expect(xr._placement.position.x).toBeCloseTo(1, 5);
    expect(xr._placement.position.z).toBeCloseTo(-1, 5);
    // Yawed to face the camera at (0, ., 2): atan2(-1, 3) ≈ -0.3217
    expect(xr._placement.rotation.y).toBeCloseTo(Math.atan2(-1, 3), 4);
    expect(hit.createAnchor).toHaveBeenCalled();
    await Promise.resolve();
    expect(xr._anchor).toEqual({ anchorSpace: {} });
  });

  it('placement tolerates a rejected anchor request', async () => {
    const { xr, sm } = await enterMR();
    const hit = {
      getPose: vi.fn(() => ({ transform: { matrix: new THREE.Matrix4().toArray() } })),
      createAnchor: vi.fn().mockRejectedValue(new Error('anchors busy')),
    };
    sm._frameCb(0.016, { getHitTestResults: vi.fn(() => [hit]), getPose: vi.fn() });
    expect(() => xr._placeCharacter()).not.toThrow();
    await Promise.resolve();
    expect(xr._anchor).toBeNull();
  });

  it('skips anchoring when anchors are unsupported', async () => {
    const { xr, sm } = await enterMR({ session: { enabledFeatures: ['local-floor', 'hit-test'] } });
    const hit = frameWithHit(xr, sm, new THREE.Matrix4());
    xr._placeCharacter();
    expect(hit.createAnchor).not.toHaveBeenCalled();
  });

  it('skips anchoring when the hit result cannot create anchors', async () => {
    const { xr, sm } = await enterMR();
    const hit = {
      getPose: vi.fn(() => ({ transform: { matrix: new THREE.Matrix4().toArray() } })),
      // no createAnchor at all
    };
    sm._frameCb(0.016, { getHitTestResults: vi.fn(() => [hit]), getPose: vi.fn() });
    expect(() => xr._placeCharacter()).not.toThrow();
    expect(xr._anchor).toBeNull();
  });

  it('_placeCharacter without a placement group is a no-op', async () => {
    const { xr } = await enterMR();
    xr._placement = null;
    expect(() => xr._placeCharacter()).not.toThrow();
  });

  it('_placeInFrontFallback without a placement group is a no-op', async () => {
    const { xr } = await enterMR();
    xr._placement = null;
    expect(() => xr._placeInFrontFallback()).not.toThrow();
  });
});

describe('dom-overlay text entry (Type in MR)', () => {
  it('prefers the page text field in MR', async () => {
    const input = { textEntryElement: document.createElement('div'), openTextEntry: vi.fn() };
    const { xr } = await enterMR({ handles: { input } });
    window.slavex.input = input;
    const kbd = vi.spyOn(xr._menu, 'showKeyboard');
    xr._onType();
    expect(input.openTextEntry).toHaveBeenCalled();
    expect(kbd).not.toHaveBeenCalled();
  });

  it('falls back to the in-VR keyboard without a text entry', async () => {
    const { xr } = await enterMR();
    const kbd = vi.spyOn(xr._menu, 'showKeyboard').mockImplementation(() => {});
    xr._onType();
    expect(kbd).toHaveBeenCalled();
  });
});

describe('teardown restoration', () => {
  it('restores background, alpha, apartment, character parent, and the pose', async () => {
    const pe = fakePoseEngine({ root: { x: 0, z: 0 }, serialize: vi.fn(() => ({ snap: 1 })), restore: vi.fn() });
    const { xr, sm, session, apartmentObj, characterObj } = await enterMR({ handles: { poseEngine: pe } });
    const bg = new THREE.Color(0xcfe0f0);
    // The manager saved the original background before nulling it; emulate that
    // the scene had one by writing through the saved slot.
    xr._bgSaved = bg;
    await xr.exitXR();
    expect(sm.scene.background).toBe(bg);
    expect(sm.renderer.setClearAlpha).toHaveBeenLastCalledWith(1);
    expect(apartmentObj.visible).toBe(true);
    expect(characterObj.parent).toBe(sm.scene); // reparented home
    expect(xr._placement).toBeNull();
    expect(xr._shadow).toBeNull();
    expect(xr._reticle.visible).toBe(false);
    expect(pe.restore).toHaveBeenLastCalledWith({ snap: 1 });
    expect(xr._poseSnapshot).toBeNull();
    expect(xr.mode).toBe('none');
  });

  it('teardown tolerates absent handles (no apartment/placement/poseEngine)', async () => {
    const session = fakeSession();
    stubNavigator(makeXR({ requestSession: vi.fn().mockResolvedValue(session) }));
    const sm = fakeSceneManager();
    const xr = new XRManager(sm);
    await xr.enterMR();
    await expect(xr.exitXR()).resolves.toBeUndefined();
    expect(xr.mode).toBe('none');
  });

  it('skips the pose restore when the engine lacks restore()', async () => {
    const pe = fakePoseEngine({ root: { x: 0, z: 0 }, serialize: vi.fn(() => ({ snap: 1 })) });
    const { xr } = await enterMR({ handles: { poseEngine: pe } });
    await expect(xr.exitXR()).resolves.toBeUndefined();
    expect(xr._poseSnapshot).toBeNull();
  });

  it('a pose engine without serialize yields no snapshot', async () => {
    const pe = fakePoseEngine({ root: { x: 0, z: 0 }, restore: vi.fn() });
    const { xr } = await enterMR({ handles: { poseEngine: pe } });
    expect(xr._poseSnapshot).toBeNull();
    await xr.exitXR();
    // restore() ran for the MR entry reset, but not for a null snapshot.
    expect(pe.restore).toHaveBeenCalledTimes(1);
  });
});
