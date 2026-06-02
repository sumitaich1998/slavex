// =============================================================================
// SceneManager.js  —  renderer, camera, controls, lights, render loop, resize.
// =============================================================================
// Intentionally minimal. Phase 1 (graphics agent) will upgrade lighting and add
// post-processing. The public surface is the contract:
//   new SceneManager(canvas) -> { scene, camera, renderer, controls,
//                                 add(obj), start(updateFn), dispose() }
// =============================================================================

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export class SceneManager {
  /** @param {HTMLCanvasElement} canvas */
  constructor(canvas) {
    this.canvas = canvas;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1a1d27);

    const { clientWidth: w, clientHeight: h } = this._size();

    this.camera = new THREE.PerspectiveCamera(50, w / h, 0.1, 100);
    // Positioned to view a person standing near the origin (~eye level, in front).
    this.camera.position.set(2.6, 1.7, 3.6);

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(w, h, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.target.set(0, 1.0, 0); // aim at torso height
    this.controls.maxPolarAngle = Math.PI * 0.495; // don't go under the floor
    this.controls.minDistance = 1.2;
    this.controls.maxDistance = 20;
    this.controls.update();

    this._addLights();

    this._clock = new THREE.Clock();
    this._updateFn = null;
    this._raf = 0;
    this._onResize = () => this._resize();
    window.addEventListener('resize', this._onResize);
  }

  _size() {
    const el = this.canvas;
    const w = el.clientWidth || window.innerWidth;
    const h = el.clientHeight || window.innerHeight;
    return { clientWidth: w, clientHeight: h };
  }

  _addLights() {
    const ambient = new THREE.AmbientLight(0xffffff, 0.55);
    this.scene.add(ambient);

    const dir = new THREE.DirectionalLight(0xffffff, 2.2);
    dir.position.set(4, 8, 5);
    dir.castShadow = true;
    dir.shadow.mapSize.set(2048, 2048);
    dir.shadow.camera.near = 0.5;
    dir.shadow.camera.far = 30;
    dir.shadow.camera.left = -6;
    dir.shadow.camera.right = 6;
    dir.shadow.camera.top = 6;
    dir.shadow.camera.bottom = -6;
    dir.shadow.bias = -0.0005;
    this.scene.add(dir);
    this.directionalLight = dir;
  }

  /** Add an Object3D (or anything with .isObject3D) to the scene. */
  add(obj) {
    this.scene.add(obj);
    return obj;
  }

  /**
   * Start the render loop. updateFn receives dt in seconds each frame and is
   * called BEFORE controls.update()/render so game logic drives the frame.
   * @param {(dt:number)=>void} updateFn
   */
  start(updateFn) {
    this._updateFn = updateFn || null;
    this._clock.start();
    const tick = () => {
      this._raf = requestAnimationFrame(tick);
      const dt = Math.min(this._clock.getDelta(), 0.05); // clamp big stalls
      if (this._updateFn) this._updateFn(dt);
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
    };
    tick();
  }

  _resize() {
    const { clientWidth: w, clientHeight: h } = this._size();
    if (w === 0 || h === 0) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  dispose() {
    cancelAnimationFrame(this._raf);
    window.removeEventListener('resize', this._onResize);
    this.controls.dispose();
    this.renderer.dispose();
  }
}
