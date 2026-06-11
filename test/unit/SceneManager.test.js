import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// --- mock the GPU/post-processing boundary (everything else stays real three) --
vi.mock('three/addons/controls/OrbitControls.js', () => ({
  OrbitControls: class {
    constructor(camera, domElement) {
      this.camera = camera;
      this.domElement = domElement;
      this.target = { set: vi.fn(), copy: vi.fn(), clone: vi.fn(() => this.target) };
      this.enableDamping = false;
      this.dampingFactor = 0;
      this.minPolarAngle = 0;
      this.maxPolarAngle = 0;
      this.minDistance = 0;
      this.maxDistance = 0;
      this.enabled = true;
      this.update = vi.fn();
      this.dispose = vi.fn();
    }
  },
}));
vi.mock('three/addons/environments/RoomEnvironment.js', () => ({
  RoomEnvironment: class {},
}));
vi.mock('three/addons/postprocessing/EffectComposer.js', () => ({
  EffectComposer: class {
    constructor(renderer) {
      this.renderer = renderer;
      this.passes = [];
      this.setPixelRatio = vi.fn();
      this.setSize = vi.fn();
      this.addPass = vi.fn((p) => this.passes.push(p));
      this.render = vi.fn();
      this.dispose = vi.fn();
    }
  },
}));
vi.mock('three/addons/postprocessing/RenderPass.js', () => ({
  RenderPass: class {
    constructor(scene, camera) {
      this.scene = scene;
      this.camera = camera;
    }
  },
}));
vi.mock('three/addons/postprocessing/GTAOPass.js', () => {
  class GTAOPass {
    constructor() {
      this.output = -1;
      this.blendIntensity = 0;
      this.updateGtaoMaterial = vi.fn();
      this.updatePdMaterial = vi.fn();
    }
  }
  GTAOPass.OUTPUT = { Default: 0 };
  return { GTAOPass };
});
vi.mock('three/addons/postprocessing/UnrealBloomPass.js', () => ({
  UnrealBloomPass: class {
    constructor(size, strength, radius, threshold) {
      this.size = size;
      this.strength = strength;
      this.radius = radius;
      this.threshold = threshold;
    }
  },
}));
vi.mock('three/addons/postprocessing/OutputPass.js', () => ({
  OutputPass: class {},
}));

const renderers = [];
vi.mock('three', async (orig) => {
  const actual = await orig();
  class FakeRenderer {
    constructor(opts) {
      this.opts = opts;
      this.domElement = opts && opts.canvas ? opts.canvas : document.createElement('canvas');
      this.shadowMap = { enabled: false, type: null };
      this.xr = { enabled: false, isPresenting: false };
      this.capabilities = { isWebGL2: true };
      this.toneMapping = 0;
      this.toneMappingExposure = 1;
      this.outputColorSpace = '';
      this.setPixelRatio = vi.fn();
      this.setSize = vi.fn();
      this.getPixelRatio = vi.fn(() => 2);
      this.getDrawingBufferSize = vi.fn((v) => (v && v.set ? (v.set(800, 600), v) : { x: 800, y: 600 }));
      this.getContext = vi.fn(() => ({}));
      this.render = vi.fn();
      this.dispose = vi.fn();
      this.setAnimationLoop = vi.fn((cb) => {
        this._loop = cb;
      });
      renderers.push(this);
    }
  }
  class FakePMREM {
    constructor(renderer) {
      this.renderer = renderer;
      this.compileEquirectangularShader = vi.fn();
      this.fromScene = vi.fn(() => ({ texture: { isTexture: true }, dispose: vi.fn() }));
      this.dispose = vi.fn();
    }
  }
  let now = 0;
  class FakeTimer {
    update() {
      now += 16;
    }
    getDelta() {
      return 0.016;
    }
  }
  return { ...actual, WebGLRenderer: FakeRenderer, PMREMGenerator: FakePMREM, Timer: FakeTimer };
});

import * as THREE from 'three';
import { SceneManager } from '../../src/scene/SceneManager.js';

function makeCanvas({ w = 640, h = 480 } = {}) {
  const c = document.createElement('canvas');
  Object.defineProperty(c, 'clientWidth', { value: w, configurable: true });
  Object.defineProperty(c, 'clientHeight', { value: h, configurable: true });
  document.body.appendChild(c);
  return c;
}

beforeEach(() => {
  renderers.length = 0;
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('SceneManager — construction', () => {
  it('builds the scene, camera, renderer, controls, lights, IBL and composer', () => {
    const sm = new SceneManager(makeCanvas());
    expect(sm.scene).toBeInstanceOf(THREE.Scene);
    expect(sm.scene.background).toBeInstanceOf(THREE.Color);
    expect(sm.camera).toBeInstanceOf(THREE.PerspectiveCamera);
    expect(sm.camera.aspect).toBeCloseTo(640 / 480, 5);
    expect(sm.renderer.shadowMap.enabled).toBe(true);
    expect(sm.renderer.opts).toMatchObject({ antialias: true, alpha: true });
    expect(sm.controls.enableDamping).toBe(true);
    expect(sm.controls.update).toHaveBeenCalled();
    // IBL installed
    expect(sm.scene.environment).toEqual({ isTexture: true });
    expect(sm.scene.environmentIntensity).toBe(0.45);
    // lights: sun + target + hemi + ambient
    expect(sm.directionalLight).toBeInstanceOf(THREE.DirectionalLight);
    expect(sm.directionalLight.castShadow).toBe(true);
    const lights = sm.scene.children.filter((o) => o.isLight);
    expect(lights).toHaveLength(3);
    // composer chain: render -> gtao -> bloom -> output
    expect(sm.composer.passes).toHaveLength(4);
    expect(sm.gtao.output).toBe(0);
    expect(sm.gtao.updateGtaoMaterial).toHaveBeenCalled();
    expect(sm.gtao.updatePdMaterial).toHaveBeenCalled();
    expect(sm.bloom.strength).toBe(0.12);
  });

  it('falls back to the window size when the canvas reports 0x0', () => {
    const c = document.createElement('canvas'); // jsdom: clientWidth/Height = 0
    document.body.appendChild(c);
    const sm = new SceneManager(c);
    expect(sm.camera.aspect).toBeCloseTo(window.innerWidth / window.innerHeight, 5);
  });
});

describe('SceneManager — add + render loop', () => {
  it('add() puts objects in the scene and returns them', () => {
    const sm = new SceneManager(makeCanvas());
    const o = new THREE.Object3D();
    expect(sm.add(o)).toBe(o);
    expect(sm.scene.children).toContain(o);
  });

  it('start() drives update -> controls -> composer in 2D mode', () => {
    const sm = new SceneManager(makeCanvas());
    const update = vi.fn();
    sm.start(update);
    expect(sm.renderer.setAnimationLoop).toHaveBeenCalled();
    sm.renderer._loop(0, null);
    expect(update).toHaveBeenCalledWith(0.016);
    expect(sm.controls.update).toHaveBeenCalled();
    expect(sm.composer.render).toHaveBeenCalledWith(0.016);
    expect(sm.renderer.render).not.toHaveBeenCalled();
  });

  it('start() with no update function still renders', () => {
    const sm = new SceneManager(makeCanvas());
    sm.start();
    sm.renderer._loop(0, null);
    expect(sm.composer.render).toHaveBeenCalled();
  });

  it('renders directly (composer bypass) while XR rendering is on', () => {
    const sm = new SceneManager(makeCanvas());
    sm.start(vi.fn());
    sm.setXRRendering(true);
    sm.renderer._loop(0, null);
    expect(sm.renderer.render).toHaveBeenCalledWith(sm.scene, sm.camera);
    expect(sm.composer.render).not.toHaveBeenCalled();
    sm.setXRRendering(false);
    sm.renderer._loop(0, null);
    expect(sm.composer.render).toHaveBeenCalled();
  });

  it('invokes the XR frame hook only when a frame exists', () => {
    const sm = new SceneManager(makeCanvas());
    const hook = vi.fn();
    sm.start(vi.fn());
    sm.onXRFrame(hook);
    sm.renderer._loop(0, null); // no frame -> no hook
    expect(hook).not.toHaveBeenCalled();
    const frame = { id: 'xrframe' };
    sm.renderer._loop(0, frame);
    expect(hook).toHaveBeenCalledWith(0.016, frame);
  });

  it('catches and warns when the XR frame hook throws', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const sm = new SceneManager(makeCanvas());
    sm.start(vi.fn());
    sm.onXRFrame(() => {
      throw new Error('hook boom');
    });
    expect(() => sm.renderer._loop(0, {})).not.toThrow();
    expect(warn).toHaveBeenCalledWith('[SceneManager] XR frame hook threw:', expect.any(Error));
  });
});

describe('SceneManager — onXRFrame subscription', () => {
  it('registers a function and returns a working unsubscribe', () => {
    const sm = new SceneManager(makeCanvas());
    const fn = vi.fn();
    const unsub = sm.onXRFrame(fn);
    expect(sm._xrFrameFn).toBe(fn);
    unsub();
    expect(sm._xrFrameFn).toBeNull();
  });

  it('clears the hook for non-function arguments', () => {
    const sm = new SceneManager(makeCanvas());
    sm.onXRFrame(vi.fn());
    sm.onXRFrame(null);
    expect(sm._xrFrameFn).toBeNull();
    sm.onXRFrame('nope');
    expect(sm._xrFrameFn).toBeNull();
  });

  it('a stale unsubscribe does not clobber a newer hook', () => {
    const sm = new SceneManager(makeCanvas());
    const first = vi.fn();
    const second = vi.fn();
    const unsubFirst = sm.onXRFrame(first);
    sm.onXRFrame(second);
    unsubFirst(); // must NOT clear `second`
    expect(sm._xrFrameFn).toBe(second);
  });
});

describe('SceneManager — resize', () => {
  it('updates camera, renderer and composer on window resize', () => {
    const c = makeCanvas();
    const sm = new SceneManager(c);
    Object.defineProperty(c, 'clientWidth', { value: 1024, configurable: true });
    Object.defineProperty(c, 'clientHeight', { value: 512, configurable: true });
    window.dispatchEvent(new Event('resize'));
    expect(sm.camera.aspect).toBeCloseTo(2, 5);
    expect(sm.renderer.setSize).toHaveBeenCalledWith(1024, 512, false);
    expect(sm.composer.setSize).toHaveBeenCalledWith(1024, 512);
  });

  it('ignores resize while an XR session is presenting', () => {
    const sm = new SceneManager(makeCanvas());
    sm.renderer.setSize.mockClear();
    sm.renderer.xr.isPresenting = true;
    sm._resize();
    expect(sm.renderer.setSize).not.toHaveBeenCalled();
  });

  it('ignores resize when the resolved size is zero', () => {
    const c = document.createElement('canvas');
    document.body.appendChild(c);
    const sm = new SceneManager(c); // built at window-size fallback
    sm.renderer.setSize.mockClear();
    const w = vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(0);
    const h = vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(0);
    try {
      sm._resize();
      expect(sm.renderer.setSize).not.toHaveBeenCalled();
    } finally {
      w.mockRestore();
      h.mockRestore();
    }
  });

  it('handles a renderer without an xr namespace', () => {
    const sm = new SceneManager(makeCanvas());
    sm.renderer.xr = null; // the `this.renderer.xr &&` guard
    expect(() => sm._resize()).not.toThrow();
  });
});

describe('SceneManager — dispose', () => {
  it('tears down the loop, listeners, controls, composer, IBL and renderer', () => {
    const sm = new SceneManager(makeCanvas());
    sm.start(vi.fn());
    const removeSpy = vi.spyOn(window, 'removeEventListener');
    sm.dispose();
    expect(sm.renderer.setAnimationLoop).toHaveBeenLastCalledWith(null);
    expect(removeSpy).toHaveBeenCalledWith('resize', sm._onResize);
    expect(sm.controls.dispose).toHaveBeenCalled();
    expect(sm.composer.dispose).toHaveBeenCalled();
    expect(sm._envRT.dispose).toHaveBeenCalled();
    expect(sm._pmrem.dispose).toHaveBeenCalled();
    expect(sm.renderer.dispose).toHaveBeenCalled();
  });

  it('tolerates missing composer/envRT/pmrem (partial construction)', () => {
    const sm = new SceneManager(makeCanvas());
    sm.composer = null;
    sm._envRT = null;
    sm._pmrem = null;
    expect(() => sm.dispose()).not.toThrow();
  });
});
