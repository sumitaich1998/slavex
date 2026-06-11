// =============================================================================
// XRManager.factoryfail.test.js — controller-model factory failure paths: the
// import/constructor failing entirely (lasers-only fallback) and a per-grip
// createControllerModel throw. Separate file: the module mock differs.
// =============================================================================
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const factoryState = vi.hoisted(() => ({ mode: 'constructor-throws' }));

vi.mock('three/addons/webxr/XRControllerModelFactory.js', () => ({
  XRControllerModelFactory: class {
    constructor() {
      if (factoryState.mode === 'constructor-throws') {
        throw new Error('profiles CDN unreachable');
      }
    }
    createControllerModel() {
      throw new Error('model build failed');
    }
  },
}));

import { XRManager } from '../../src/xr/XRManager.js';
import { fakeSceneManager, fakeSession, makeXR, stubNavigator, clearWindowApp } from './_xrHelpers.js';

let warnSpy;
beforeEach(() => {
  warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  warnSpy.mockRestore();
  vi.unstubAllGlobals();
  clearWindowApp();
});

describe('controller model factory failures', () => {
  it('falls back to ray lasers when the factory cannot be constructed', async () => {
    factoryState.mode = 'constructor-throws';
    const session = fakeSession();
    stubNavigator(makeXR({ requestSession: vi.fn().mockResolvedValue(session) }));
    const sm = fakeSceneManager();
    const xr = new XRManager(sm);
    expect(await xr.enterVR()).toBe(true);
    expect(warnSpy).toHaveBeenCalledWith(
      '[XRManager] controller models unavailable; using ray lasers only.',
      expect.any(Error)
    );
    // Lasers still exist; grips carry no models.
    expect(xr._controllers[0].children.some((o) => o.name === 'laser')).toBe(true);
    expect(xr._grips[0].children).toHaveLength(0);
  });

  it('keeps the grip bare when createControllerModel throws', async () => {
    factoryState.mode = 'create-throws';
    const session = fakeSession();
    stubNavigator(makeXR({ requestSession: vi.fn().mockResolvedValue(session) }));
    const sm = fakeSceneManager();
    const xr = new XRManager(sm);
    expect(await xr.enterVR()).toBe(true);
    expect(xr._grips[0].children).toHaveLength(0); // add was skipped, not fatal
    expect(xr.mode).toBe('vr');
  });
});
