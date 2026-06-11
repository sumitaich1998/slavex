// =============================================================================
// test/setup.js — global test setup (runs before every test file).
// =============================================================================
// jsdom ships without a real <canvas> 2D context (getContext returns null). A lot
// of the codebase paints procedural textures / VR panels on an offscreen canvas
// (materials.js, xr/Panel3D.js, XRManager's contact shadow). We install a faithful
// no-op 2D context so those modules run unchanged under jsdom — three's
// CanvasTexture only needs the canvas element itself, not real pixels.
//
// Node-environment suites (server/, scripts/, pure-logic) have no `document`, so
// the canvas stub simply no-ops there.
// =============================================================================

import { afterEach, vi } from 'vitest';

/** A gradient stub: only addColorStop is ever called on it. */
function makeGradient() {
  return { addColorStop() {} };
}

/**
 * A complete-enough CanvasRenderingContext2D stand-in. Drawing calls are no-ops;
 * measureText returns a width proportional to the string length so text-fitting
 * loops (Panel3D._fit) terminate and behave deterministically.
 */
function makeContext2D(canvas) {
  const ctx = {
    canvas,
    // mutable style/state properties (assigned all over the drawing code)
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    globalAlpha: 1,
    font: '10px sans-serif',
    textAlign: 'start',
    textBaseline: 'alphabetic',
    lineCap: 'butt',
    lineJoin: 'miter',
    // path + shape ops
    clearRect() {},
    fillRect() {},
    strokeRect() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    bezierCurveTo() {},
    quadraticCurveTo() {},
    arc() {},
    arcTo() {},
    rect() {},
    ellipse() {},
    fill() {},
    stroke() {},
    clip() {},
    // text
    fillText() {},
    strokeText() {},
    measureText(t) {
      return { width: String(t == null ? '' : t).length * 6 };
    },
    // transforms / state
    save() {},
    restore() {},
    translate() {},
    rotate() {},
    scale() {},
    transform() {},
    setTransform() {},
    resetTransform() {},
    // gradients / images
    createLinearGradient: makeGradient,
    createRadialGradient: makeGradient,
    createPattern: () => null,
    drawImage() {},
    putImageData() {},
    getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(Math.max(0, w * h * 4)) }),
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(Math.max(0, w * h * 4)) }),
    setLineDash() {},
    getLineDash: () => [],
  };
  return ctx;
}

if (typeof HTMLCanvasElement !== 'undefined') {
  HTMLCanvasElement.prototype.getContext = function getContext(type) {
    if (type === '2d') {
      if (!this.__ctx2d) this.__ctx2d = makeContext2D(this);
      return this.__ctx2d;
    }
    // WebGL contexts are never needed (renderers are mocked where used).
    return null;
  };
  // jsdom logs "Not implemented: navigation" for blur/focus in some flows; harmless.
}

// -----------------------------------------------------------------------------
// Deterministic localStorage for DOM suites. Node >=22 exposes an experimental
// global `localStorage` that is non-functional without --localstorage-file and
// SHADOWS jsdom's implementation under vitest, so storage-dependent code would
// throw "localStorage.clear is not a function". Install a faithful Map-backed
// Storage on globalThis for jsdom environments so settings/persistence code runs
// deterministically. Node-only suites keep whatever Node provides (they stub it
// themselves when they need to model "no storage").
// -----------------------------------------------------------------------------
function makeMemoryStorage() {
  const map = new Map();
  return {
    get length() {
      return map.size;
    },
    key(i) {
      return [...map.keys()][i] ?? null;
    },
    getItem(k) {
      return map.has(String(k)) ? map.get(String(k)) : null;
    },
    setItem(k, v) {
      map.set(String(k), String(v));
    },
    removeItem(k) {
      map.delete(String(k));
    },
    clear() {
      map.clear();
    },
  };
}

if (typeof document !== 'undefined') {
  Object.defineProperty(globalThis, 'localStorage', {
    value: makeMemoryStorage(),
    configurable: true,
    writable: true,
  });
  if (typeof window !== 'undefined' && window !== globalThis) {
    try {
      Object.defineProperty(window, 'localStorage', {
        value: globalThis.localStorage,
        configurable: true,
      });
    } catch {
      /* jsdom may refuse; the globalThis binding is the one bare lookups hit */
    }
  }
}

// Keep the DOM clean between tests so injected singletons (HUD/settings <style>
// blocks, modal roots, gear buttons) from one test never bleed into the next.
afterEach(() => {
  if (typeof document !== 'undefined' && document.body) {
    document.body.innerHTML = '';
    if (document.head) document.head.innerHTML = '';
  }
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.clear();
    } catch {
      /* ignore */
    }
  }
  vi.useRealTimers();
});
