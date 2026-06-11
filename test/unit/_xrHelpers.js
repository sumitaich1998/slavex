// =============================================================================
// test/unit/_xrHelpers.js — shared (non-test) fixtures for the xr/* suites.
// =============================================================================
// NOT a test file (no `.test.` in the name, so vitest never collects it). These
// build REAL three.js objects plus the small fakes the XRManager needs: a fake
// SceneManager (XRManager never builds a renderer itself), a fake XRSession, a
// navigator.xr stub, and a fake InputManager/PoseEngine. Mirrors the recipes in
// the task brief.
// =============================================================================
import * as THREE from 'three';
import { vi } from 'vitest';

/**
 * A fake SceneManager. `scene`/`camera`/`controls` are REAL three objects so the
 * source's `cam.position.clone()`, `controls.target.clone()`, `scene.add()`, …
 * all behave. `renderer.xr.getController(i)` returns a real Group (EventDispatcher
 * powered) so addEventListener/dispatchEvent work.
 *
 * opts:
 *   scene, camera, controls (pass `controls:null` to omit OrbitControls)
 *   refSpace        -> what renderer.xr.getReferenceSpace() returns (default {})
 *   clearAlpha      -> what renderer.getClearAlpha() returns (default 1)
 *   renderer:false  -> make the renderer null (to exercise `if (r)` guards)
 */
export function fakeSceneManager(opts = {}) {
  const scene = opts.scene || new THREE.Scene();
  const camera = opts.camera || new THREE.PerspectiveCamera(70, 1, 0.1, 100);
  const controls =
    'controls' in opts
      ? opts.controls
      : { target: new THREE.Vector3(), enabled: true, update: vi.fn() };

  let renderer = null;
  if (opts.renderer !== false) {
    const xr = {
      enabled: false,
      isPresenting: false,
      setReferenceSpaceType: vi.fn(),
      setSession: opts.setSession || vi.fn().mockResolvedValue(undefined),
      getController: vi.fn((i) => {
        const c = new THREE.Group();
        c.userData = {};
        c.name = `controller${i}`;
        return c;
      }),
      getControllerGrip: vi.fn(() => new THREE.Group()),
      getReferenceSpace: vi.fn(() =>
        'refSpace' in opts ? opts.refSpace : {}
      ),
      ...(opts.xr || {}),
    };
    renderer = {
      xr,
      getClearAlpha: vi.fn(() => (opts.clearAlpha != null ? opts.clearAlpha : 1)),
      setClearAlpha: vi.fn(),
      ...(opts.rendererExtra || {}),
    };
  }

  const unsub = vi.fn();
  const sm = {
    scene,
    camera,
    controls,
    renderer,
    setXRRendering: vi.fn(),
    _resize: opts._resize || vi.fn(),
    _unsub: unsub,
    _frameCb: null,
  };
  sm.onXRFrame = vi.fn((cb) => {
    sm._frameCb = cb;
    return unsub;
  });
  return sm;
}

/**
 * A fake XRSession. `addEventListener` captures handlers; `_fire(type)` invokes
 * them (so a device-initiated 'end' can be simulated). `end()` fires 'end' too —
 * but ONLY if an 'end' handler is registered, so the setSession-failure path
 * (which calls session.end() before wiring the handler) never prematurely runs
 * cleanup. enabledFeatures is left undefined unless provided.
 */
export function fakeSession(opts = {}) {
  const handlers = {};
  const session = {
    addEventListener: vi.fn((type, fn) => {
      (handlers[type] || (handlers[type] = [])).push(fn);
    }),
    removeEventListener: vi.fn((type, fn) => {
      const arr = handlers[type] || [];
      const i = arr.indexOf(fn);
      if (i >= 0) arr.splice(i, 1);
    }),
    end: vi.fn(() => {
      session._fire('end');
      return Promise.resolve();
    }),
    requestReferenceSpace: vi.fn().mockResolvedValue(opts.viewerSpace || {}),
    getHitTestResults: vi.fn(() => opts.hitResults || []),
    getPose: vi.fn(() => opts.anchorPose || null),
    _handlers: handlers,
    _fire(type, ev) {
      (handlers[type] || []).slice().forEach((fn) => fn(ev));
    },
  };
  if ('enabledFeatures' in opts) session.enabledFeatures = opts.enabledFeatures;
  if (opts.hasHitTest !== false) {
    session.requestHitTestSource = vi
      .fn()
      .mockResolvedValue(opts.hitSource || { cancel: vi.fn() });
  }
  return Object.assign(session, opts.overrides || {});
}

/** Build a navigator.xr stub object. */
export function makeXR(opts = {}) {
  return {
    isSessionSupported:
      opts.isSessionSupported || vi.fn().mockResolvedValue(true),
    requestSession: opts.requestSession || vi.fn(),
  };
}

/**
 * Stub globalThis.navigator. Pass an xr object for "supported"; pass nothing/null
 * for "unsupported" (navigator with no .xr). Remember to vi.unstubAllGlobals().
 */
export function stubNavigator(xr) {
  vi.stubGlobal('navigator', xr ? { xr } : {});
}

/** Remove window.slavex + window.runCommand between tests. */
export function clearWindowApp() {
  if (typeof window !== 'undefined') {
    delete window.slavex;
    delete window.runCommand;
  }
}

/** A fake PoseEngine (root for the shadow; serialize/restore optional). */
export function fakePoseEngine(opts = {}) {
  const pe = {};
  if ('root' in opts) pe.root = opts.root;
  if (opts.serialize) pe.serialize = opts.serialize;
  if (opts.restore) pe.restore = opts.restore;
  return pe;
}
