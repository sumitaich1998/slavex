// =============================================================================
// SceneManager.js  —  renderer, camera, controls, lighting, IBL, post-FX, loop.
// =============================================================================
// Phase 1 (graphics agent). Best-looking-real-time setup:
//   - ACESFilmic tone mapping + sRGB output + PCFSoft shadows, pixelRatio<=2
//   - warm directional "sun" through the windows with a fitted, low-acne shadow
//   - hemisphere + ambient fill, RoomEnvironment IBL for PBR reflections/ambient
//   - EffectComposer: RenderPass -> GTAO (AO) -> subtle UnrealBloom -> OutputPass
//   - OrbitControls framing the character in the living room (chest-height target)
//
// PUBLIC SURFACE (locked contract — keep names/signatures):
//   new SceneManager(canvas) -> { scene, camera, renderer, controls,
//                                 add(obj), start(updateFn), dispose() }
//
// Note on accent lights: the apartment's lamp fixtures (floor lamp, pendants,
// nightstand + vanity lamps, under-cabinet) own their small point lights inside
// Apartment.js, co-located with their emissive meshes — only that file knows
// where the fixtures sit. SceneManager owns the global rig (sun, fill, IBL).
// =============================================================================

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export class SceneManager {
  /** @param {HTMLCanvasElement} canvas */
  constructor(canvas) {
    this.canvas = canvas;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xcfe0f0); // bright daylight beyond windows

    const { clientWidth: w, clientHeight: h } = this._size();

    // --- camera --------------------------------------------------------------
    this.camera = new THREE.PerspectiveCamera(46, w / h, 0.1, 100);
    // Pleasant 3/4 view from inside the front-right, framing the character in the
    // living room. Kept INSIDE the shell so the near walls stay behind the camera.
    this.camera.position.set(2.9, 1.62, 3.35);

    // --- renderer ------------------------------------------------------------
    // `alpha: true` is REQUIRED for immersive-ar passthrough (the framebuffer needs
    // an alpha channel so the Quest compositor can show the real room behind the
    // man). It is invisible in 2D / VR because `scene.background` is opaque, so the
    // desktop look is unchanged. XRManager flips renderer.xr.* on entering a session.
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(w, h, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.85;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    // --- controls ------------------------------------------------------------
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.075;
    this.controls.target.set(0.0, 1.0, 0.0); // ~chest height of the character
    this.controls.minPolarAngle = 0.2;
    this.controls.maxPolarAngle = Math.PI * 0.495; // never dip under the floor
    this.controls.minDistance = 1.8;
    this.controls.maxDistance = 7.0;
    this.controls.update();

    // --- lighting + IBL + post-fx -------------------------------------------
    this._addEnvironment();
    this._addLights();
    this._setupComposer();

    this._timer = new THREE.Timer();
    this._updateFn = null;
    this._raf = 0;
    // --- XR render hook ------------------------------------------------------
    // When an XR session is presenting, XRManager calls setXRRendering(true): the
    // loop then renders the scene DIRECTLY (renderer.render) instead of through the
    // EffectComposer, because post-processing passes do not work inside a WebXR
    // session. `_xrFrameFn` (set via onXRFrame) is invoked with (dt, XRFrame) each
    // frame WHILE presenting so XRManager can run hit-testing / controllers /
    // locomotion against the live XRFrame. Both default off -> 2D path unchanged.
    this._xrRendering = false;
    this._xrFrameFn = null;
    this._onResize = () => this._resize();
    window.addEventListener('resize', this._onResize);
  }

  _size() {
    const el = this.canvas;
    const w = el.clientWidth || window.innerWidth;
    const h = el.clientHeight || window.innerHeight;
    return { clientWidth: w, clientHeight: h };
  }

  // --- image-based lighting (realistic ambient + reflections) ----------------
  _addEnvironment() {
    this._pmrem = new THREE.PMREMGenerator(this.renderer);
    this._pmrem.compileEquirectangularShader();
    const envScene = new RoomEnvironment();
    this._envRT = this._pmrem.fromScene(envScene, 0.04);
    this.scene.environment = this._envRT.texture;
    this.scene.environmentIntensity = 0.45; // keep IBL as a soft fill, sun leads
    // RoomEnvironment scenes dispose cleanly via their own geometry/materials GC.
  }

  // --- lights ----------------------------------------------------------------
  _addLights() {
    // Warm directional "sun" raking in through the right-hand windows.
    const sun = new THREE.DirectionalLight(0xffe9c8, 2.1);
    sun.position.set(10.5, 8.5, 1.5);
    sun.target.position.set(-0.5, 0.6, 0.6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.near = 0.5;
    sc.far = 42;
    sc.left = -9;
    sc.right = 9;
    sc.top = 8;
    sc.bottom = -8;
    sun.shadow.bias = -0.00018;
    sun.shadow.normalBias = 0.025;
    sun.shadow.radius = 3; // softer PCF penumbra
    this.scene.add(sun);
    this.scene.add(sun.target);
    this.directionalLight = sun;

    // Sky/ground hemisphere fill so shadowed sides aren't muddy.
    const hemi = new THREE.HemisphereLight(0xdcebff, 0x4a4036, 0.45);
    hemi.position.set(0, 5, 0);
    this.scene.add(hemi);

    // Gentle global ambient lift.
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.18));
  }

  // --- post-processing -------------------------------------------------------
  _setupComposer() {
    const dpr = this.renderer.getPixelRatio();
    const buf = this.renderer.getDrawingBufferSize(new THREE.Vector2());

    this.composer = new EffectComposer(this.renderer);
    this.composer.setPixelRatio(dpr);

    this.renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(this.renderPass);

    // Ground-truth ambient occlusion (subtle contact darkening in cavities).
    this.gtao = new GTAOPass(this.scene, this.camera, buf.x, buf.y);
    this.gtao.output = GTAOPass.OUTPUT.Default;
    this.gtao.blendIntensity = 0.7;
    this.gtao.updateGtaoMaterial({
      radius: 0.45,
      distanceExponent: 1.0,
      thickness: 1.0,
      scale: 1.0,
      samples: 16,
      screenSpaceRadius: false,
    });
    this.gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 4, rings: 2, samples: 16 });
    this.composer.addPass(this.gtao);

    // Subtle bloom — only the emissive lamps/screens glow, not the whole room.
    // Low strength + high threshold so the bright daylight windows don't bleed
    // their glow across the scene and wash everything out.
    this.bloom = new UnrealBloomPass(new THREE.Vector2(buf.x, buf.y), 0.12, 0.4, 0.95);
    this.composer.addPass(this.bloom);

    // Final tone mapping + sRGB conversion (reads renderer.toneMapping/exposure).
    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);

    const { clientWidth: w, clientHeight: h } = this._size();
    this.composer.setSize(w, h);
  }

  /** Add an Object3D (or anything with .isObject3D) to the scene. */
  add(obj) {
    this.scene.add(obj);
    return obj;
  }

  /**
   * Start the render loop. updateFn receives dt in seconds each frame and is
   * called BEFORE controls.update()/render so game logic drives the frame.
   *
   * Uses renderer.setAnimationLoop (NOT requestAnimationFrame): this is REQUIRED
   * for WebXR — once a session is presenting, three drives this same callback from
   * the XRSession's frame loop and passes the live XRFrame. In 2D it behaves
   * exactly like the old rAF loop and renders through the EffectComposer; in an XR
   * session (setXRRendering(true)) it renders directly (composer bypass) and runs
   * the XR per-frame hook.
   * @param {(dt:number)=>void} updateFn
   */
  start(updateFn) {
    this._updateFn = updateFn || null;
    this.renderer.setAnimationLoop((_time, frame) => {
      this._timer.update();
      const dt = Math.min(this._timer.getDelta(), 0.05); // clamp big stalls

      // XR per-frame hook (hit-test, controllers, locomotion) — only while a real
      // XRFrame exists. Runs BEFORE the game update so placement/locomotion is
      // settled before the character/pose engine read positions this frame.
      if (this._xrFrameFn && frame) {
        try {
          this._xrFrameFn(dt, frame);
        } catch (err) {
          console.warn('[SceneManager] XR frame hook threw:', err);
        }
      }

      if (this._updateFn) this._updateFn(dt);

      if (this._xrRendering) {
        // Inside a WebXR session: render directly (EffectComposer can't be used).
        // OrbitControls are inert here — the headset drives the camera.
        this.renderer.render(this.scene, this.camera);
      } else {
        this.controls.update();
        this.composer.render(dt);
      }
    });
  }

  /**
   * Toggle direct (composer-bypassing) rendering for an active WebXR session.
   * XRManager calls setXRRendering(true) on enter and (false) on exit. Keeping the
   * flag here means the single render loop serves both 2D and XR with no duplicate
   * loops. No-op for 2D when left false (the default).
   * @param {boolean} on
   */
  setXRRendering(on) {
    this._xrRendering = !!on;
  }

  /**
   * Register a per-frame callback invoked with (dt, XRFrame) on every animation
   * frame WHILE an XR session is presenting (when three supplies a live XRFrame).
   * XRManager uses this for WebXR hit-testing, controller raycasts and locomotion.
   * Pass null/omit to clear. Returns an unsubscribe fn.
   * @param {((dt:number, frame:XRFrame)=>void)|null} fn
   * @returns {() => void}
   */
  onXRFrame(fn) {
    this._xrFrameFn = typeof fn === 'function' ? fn : null;
    return () => {
      if (this._xrFrameFn === fn) this._xrFrameFn = null;
    };
  }

  _resize() {
    // While presenting, the XR compositor owns the drawing-buffer size; touching
    // renderer/composer size here would fight it. Resume normal sizing on exit.
    if (this.renderer.xr && this.renderer.xr.isPresenting) return;
    const { clientWidth: w, clientHeight: h } = this._size();
    if (w === 0 || h === 0) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.composer.setSize(w, h);
  }

  dispose() {
    this.renderer.setAnimationLoop(null);
    window.removeEventListener('resize', this._onResize);
    this.controls.dispose();
    if (this.composer) this.composer.dispose();
    if (this._envRT) this._envRT.dispose();
    if (this._pmrem) this._pmrem.dispose();
    this.renderer.dispose();
  }
}
