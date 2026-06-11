// =============================================================================
// XRManager.core.test.js — feature detection, mode events, refs resolution,
// session entry/exit (VR + MR), and the session-end restoration path.
// =============================================================================
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as THREE from 'three';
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

describe('feature detection', () => {
  it('reports unsupported without navigator.xr', async () => {
    stubNavigator(null);
    const xr = new XRManager(fakeSceneManager());
    expect(xr.supported).toBe(false);
    expect(await xr.init()).toEqual({ supported: false, vr: false, mr: false });
    expect(await xr.enterVR()).toBe(false);
    expect(warnSpy).toHaveBeenCalledWith('[XRManager] WebXR not available in this browser.');
  });

  it('probes vr/mr support and caches the answers', async () => {
    const isSessionSupported = vi.fn(async (mode) => mode === 'immersive-vr');
    stubNavigator(makeXR({ isSessionSupported }));
    const xr = new XRManager(fakeSceneManager());
    expect(await xr.init()).toEqual({ supported: true, vr: true, mr: false });
    await xr.isVRSupported();
    await xr.isARSupported();
    expect(isSessionSupported).toHaveBeenCalledTimes(2); // cached after init
  });

  it('treats a probe rejection as unsupported', async () => {
    stubNavigator(makeXR({ isSessionSupported: vi.fn().mockRejectedValue(new Error('nope')) }));
    const xr = new XRManager(fakeSceneManager());
    expect(await xr.isVRSupported()).toBe(false);
  });

  it('treats a missing isSessionSupported as unsupported', async () => {
    stubNavigator({ requestSession: vi.fn() }); // xr without isSessionSupported
    const xr = new XRManager(fakeSceneManager());
    expect(await xr.isVRSupported()).toBe(false);
  });
});

describe('mode + listeners', () => {
  it('starts in none and notifies subscribers on change', async () => {
    const session = fakeSession();
    stubNavigator(makeXR({ requestSession: vi.fn().mockResolvedValue(session) }));
    const xr = new XRManager(fakeSceneManager());
    const seen = [];
    const unsub = xr.onModeChange((m) => seen.push(m));
    expect(xr.mode).toBe('none');
    await xr.enterVR();
    expect(xr.mode).toBe('vr');
    expect(seen).toEqual(['vr']);
    unsub();
    await xr.exitXR();
    expect(seen).toEqual(['vr']); // unsubscribed before the 'none' event
  });

  it('ignores non-function listeners and survives throwing ones', async () => {
    const session = fakeSession();
    stubNavigator(makeXR({ requestSession: vi.fn().mockResolvedValue(session) }));
    const xr = new XRManager(fakeSceneManager());
    expect(typeof xr.onModeChange('not-a-fn')).toBe('function'); // inert unsub
    xr.onModeChange(() => {
      throw new Error('listener exploded');
    });
    await xr.enterVR();
    expect(xr.mode).toBe('vr');
    expect(warnSpy).toHaveBeenCalledWith('[XRManager] onModeChange listener threw:', expect.any(Error));
  });

  it('_setMode is a no-op for the same mode', () => {
    stubNavigator(null);
    const xr = new XRManager(fakeSceneManager());
    const cb = vi.fn();
    xr.onModeChange(cb);
    xr._setMode('none');
    expect(cb).not.toHaveBeenCalled();
  });
});

describe('_refs resolution', () => {
  it('prefers window.slavex handles', () => {
    stubNavigator(null);
    const sm = fakeSceneManager();
    const xr = new XRManager(sm);
    const apartment = { object3D: new THREE.Group(), walkableBounds: { minX: -1, maxX: 1, minZ: -1, maxZ: 1 } };
    const characterManager = { object3D: new THREE.Group() };
    window.slavex = { apartment, characterManager, poseEngine: fakePoseEngine(), input: { id: 'input' } };
    const refs = xr._refs();
    expect(refs.apartmentObj).toBe(apartment.object3D);
    expect(refs.characterObj).toBe(characterManager.object3D);
    expect(refs.input).toEqual({ id: 'input' });
    expect(refs.apartment).toBe(apartment);
  });

  it('falls back to scene-graph lookups by name', () => {
    stubNavigator(null);
    const sm = fakeSceneManager();
    const apt = new THREE.Group();
    apt.name = 'Apartment';
    const char = new THREE.Group();
    char.name = 'CharacterManager';
    sm.scene.add(apt, char);
    const xr = new XRManager(sm);
    const refs = xr._refs();
    expect(refs.apartmentObj).toBe(apt);
    expect(refs.characterObj).toBe(char);
    expect(refs.poseEngine).toBeNull();
    expect(refs.input).toBeNull();
  });

  it('returns nulls with neither handles nor named objects', () => {
    stubNavigator(null);
    const xr = new XRManager(fakeSceneManager());
    const refs = xr._refs();
    expect(refs.apartmentObj).toBeNull();
    expect(refs.characterObj).toBeNull();
  });
});

describe('session entry (VR)', () => {
  it('requests an immersive-vr session, wires the renderer, and places the rig', async () => {
    const session = fakeSession();
    const requestSession = vi.fn().mockResolvedValue(session);
    stubNavigator(makeXR({ requestSession }));
    const sm = fakeSceneManager();
    const xr = new XRManager(sm);

    expect(await xr.enterVR()).toBe(true);
    expect(requestSession).toHaveBeenCalledWith('immersive-vr', {
      optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'],
    });
    expect(sm.renderer.xr.enabled).toBe(true);
    expect(sm.renderer.xr.setReferenceSpaceType).toHaveBeenCalledWith('local-floor');
    expect(sm.renderer.xr.setSession).toHaveBeenCalledWith(session);
    expect(sm.setXRRendering).toHaveBeenCalledWith(true);
    expect(sm.onXRFrame).toHaveBeenCalled();
    expect(xr._rig.position.x).toBeCloseTo(2.0, 5);
    expect(xr._rig.rotation.y).toBeCloseTo(0.738, 5);
    expect(xr._rig.children).toContain(sm.camera);
    expect(xr._teleportMarker.visible).toBe(false);
    expect(xr._menu.commandPanel.mesh.visible).toBe(true);
    expect(xr.mode).toBe('vr');
  });

  it('returns true immediately when already in the requested mode', async () => {
    const session = fakeSession();
    const requestSession = vi.fn().mockResolvedValue(session);
    stubNavigator(makeXR({ requestSession }));
    const xr = new XRManager(fakeSceneManager());
    await xr.enterVR();
    expect(await xr.enterVR()).toBe(true);
    expect(requestSession).toHaveBeenCalledTimes(1);
  });

  it('returns false when requestSession rejects', async () => {
    stubNavigator(makeXR({ requestSession: vi.fn().mockRejectedValue(new Error('denied')) }));
    const xr = new XRManager(fakeSceneManager());
    expect(await xr.enterVR()).toBe(false);
    expect(xr.mode).toBe('none');
  });

  it('ends the session and returns false when setSession fails', async () => {
    const session = fakeSession();
    const sm = fakeSceneManager({ setSession: vi.fn().mockRejectedValue(new Error('gl lost')) });
    stubNavigator(makeXR({ requestSession: vi.fn().mockResolvedValue(session) }));
    const xr = new XRManager(sm);
    expect(await xr.enterVR()).toBe(false);
    expect(session.end).toHaveBeenCalled();
    expect(sm.renderer.xr.enabled).toBe(false);
    expect(xr.mode).toBe('none');
  });

  it('survives session.end ALSO failing after a setSession failure', async () => {
    const session = fakeSession({ overrides: { end: vi.fn().mockRejectedValue(new Error('double fail')) } });
    const sm = fakeSceneManager({ setSession: vi.fn().mockRejectedValue(new Error('gl lost')) });
    stubNavigator(makeXR({ requestSession: vi.fn().mockResolvedValue(session) }));
    const xr = new XRManager(sm);
    expect(await xr.enterVR()).toBe(false);
  });
});

describe('exit + session end restoration', () => {
  it('exitXR ends the active session and restores the desktop view', async () => {
    const session = fakeSession();
    stubNavigator(makeXR({ requestSession: vi.fn().mockResolvedValue(session) }));
    const sm = fakeSceneManager();
    sm.camera.position.set(2.9, 1.62, 3.35);
    const camPos = sm.camera.position.clone();
    const xr = new XRManager(sm);
    await xr.enterVR();
    await xr.exitXR();
    expect(session.end).toHaveBeenCalled();
    expect(xr.mode).toBe('none');
    expect(sm.camera.position.distanceTo(camPos)).toBeLessThan(1e-9);
    expect(sm.controls.enabled).toBe(true);
    expect(sm.controls.update).toHaveBeenCalled();
    expect(sm.setXRRendering).toHaveBeenLastCalledWith(false);
    expect(sm._unsub).toHaveBeenCalled(); // frame hook unsubscribed
    expect(sm._resize).toHaveBeenCalled();
    expect(xr._menu.commandPanel.mesh.visible).toBe(false);
  });

  it('exitXR with no session is a no-op', async () => {
    stubNavigator(null);
    const xr = new XRManager(fakeSceneManager());
    await expect(xr.exitXR()).resolves.toBeUndefined();
  });

  it('exitXR swallows a session.end rejection (the end handler still cleans up)', async () => {
    const session = fakeSession();
    session.end = vi.fn(() => {
      session._fire('end');
      return Promise.reject(new Error('already ended'));
    });
    stubNavigator(makeXR({ requestSession: vi.fn().mockResolvedValue(session) }));
    const xr = new XRManager(fakeSceneManager());
    await xr.enterVR();
    await xr.exitXR();
    expect(xr.mode).toBe('none');
  });

  it('a device-initiated end (event without exitXR) restores once, not twice', async () => {
    const session = fakeSession();
    stubNavigator(makeXR({ requestSession: vi.fn().mockResolvedValue(session) }));
    const sm = fakeSceneManager();
    const xr = new XRManager(sm);
    await xr.enterVR();
    session._fire('end');
    session._fire('end'); // guarded by _ended
    expect(xr.mode).toBe('none');
    expect(sm.setXRRendering.mock.calls.filter(([v]) => v === false)).toHaveLength(1);
  });

  it('restores even with controls absent and survives a throwing _resize', async () => {
    const session = fakeSession();
    const sm = fakeSceneManager({ controls: null, _resize: vi.fn(() => { throw new Error('resize boom'); }) });
    stubNavigator(makeXR({ requestSession: vi.fn().mockResolvedValue(session) }));
    const xr = new XRManager(sm);
    await xr.enterVR();
    await expect(xr.exitXR()).resolves.toBeUndefined();
    expect(xr.mode).toBe('none');
  });

  it('toggleMode switches vr -> mr -> vr and is false from none', async () => {
    const sessions = [];
    const requestSession = vi.fn(async () => {
      const s = fakeSession({ hasHitTest: false });
      sessions.push(s);
      return s;
    });
    stubNavigator(makeXR({ requestSession }));
    const xr = new XRManager(fakeSceneManager());
    expect(await xr.toggleMode()).toBe(false); // none -> nothing
    await xr.enterVR();
    await xr.toggleMode();
    expect(xr.mode).toBe('mr');
    expect(requestSession).toHaveBeenLastCalledWith('immersive-ar', expect.objectContaining({
      requiredFeatures: ['local-floor'],
    }));
    await xr.toggleMode();
    expect(xr.mode).toBe('vr');
    expect(sessions[0].end).toHaveBeenCalled();
    expect(sessions[1].end).toHaveBeenCalled();
  });
});

describe('_ensureXR construction details', () => {
  it('builds rig/controllers/lasers once and reuses them on re-entry', async () => {
    const session = fakeSession();
    stubNavigator(makeXR({ requestSession: vi.fn().mockResolvedValue(session) }));
    const sm = fakeSceneManager();
    const xr = new XRManager(sm);
    await xr.enterVR();
    const rig = xr._rig;
    const controllers = [...xr._controllers];
    await xr.exitXR();
    await xr.enterVR();
    expect(xr._rig).toBe(rig);
    expect(xr._controllers[0]).toBe(controllers[0]);
    expect(sm.renderer.xr.getController).toHaveBeenCalledTimes(2); // 2 controllers, once
  });

  it('attaches laser groups with line + cursor to each controller', async () => {
    const session = fakeSession();
    stubNavigator(makeXR({ requestSession: vi.fn().mockResolvedValue(session) }));
    const xr = new XRManager(fakeSceneManager());
    await xr.enterVR();
    for (const c of xr._controllers) {
      const laser = c.children.find((o) => o.name === 'laser');
      expect(laser).toBeTruthy();
      expect(laser.userData.line).toBeTruthy();
      expect(laser.userData.cursor.visible).toBe(false);
    }
  });
});
