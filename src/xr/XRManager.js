// =============================================================================
// xr/XRManager.js  —  WebXR (VR / MR) manager  [IMPLEMENTED]
// =============================================================================
// Owns ALL WebXR concerns for the Quest 3 (and any WebXR device):
//   * feature detection (REAL — unchanged contract)
//   * immersive VR  ('immersive-vr')   — the virtual apartment, at 1:1 human scale,
//     with a player rig, controller lasers, a wrist command panel, and comfortable
//     teleport + snap-turn locomotion.
//   * passthrough MR ('immersive-ar')  — ONLY the man, placed in the user's REAL
//     room via a hit-test reticle + (optional) XR anchors, with a soft contact
//     shadow; the virtual apartment is hidden and the background made see-through.
//   * VR <-> MR toggle + clean exit that restores the exact desktop view.
//
// It drives nothing itself: the render loop lives in SceneManager, which exposes
// setXRRendering(bool) (composer bypass — post-FX can't run in a WebXR session)
// and onXRFrame(fn) (a per-frame hook fed the live XRFrame). main.js wires the two
// "Enter VR / Enter MR" buttons to enterVR()/enterMR(); the in-headset UI (XRMenu)
// routes every command back through the shared InputManager.
//
// main.js constructs `new XRManager(sceneManager)` and exposes the rest of the app
// on window.slavex — so the other systems (apartment, characterManager, poseEngine,
// input) are resolved lazily from there (with a scene-graph fallback), keeping this
// file's only hard dependency the SceneManager it is handed.
//
// INTERFACE (locked — main.js depends on these names/signatures):
//   new XRManager(sceneManager)
//   await init()                  -> probe device support (call once at boot)
//   get supported                 -> boolean (navigator.xr exists)
//   isVRSupported(): Promise<bool>
//   isARSupported(): Promise<bool>
//   await enterVR()               -> enter immersive VR
//   await enterMR()               -> enter passthrough MR
//   exitXR()                      -> leave XR
//   get mode()                    -> 'none' | 'vr' | 'mr'
//   onModeChange(cb)              -> subscribe; returns an unsubscribe fn
//   --- added ---
//   await toggleMode()            -> switch VR <-> MR (ends one session, starts the other)
// =============================================================================

import * as THREE from 'three';
import { XRMenu } from './XRMenu.js';

let _ControllerModelFactory = null; // lazily imported (pulls a GLTF loader + CDN profiles)

// Where the player stands when entering VR: an open spot in the living/dining area
// facing the man near the room centre. y stays 0 (local-floor == apartment floor).
const VR_STAND = { x: 2.0, z: 2.2, yaw: 0.738 };

// Fallback walkable box for teleport when the apartment bounds aren't reachable.
const FALLBACK_BOUNDS = { minX: -5.6, maxX: 5.6, minZ: -4.2, maxZ: 4.2 };

const SNAP_TURN_RAD = (30 * Math.PI) / 180;
const TELEPORT_PUSH = 0.6; // thumbstick forward threshold to aim a teleport
const SNAP_PUSH = 0.7; // thumbstick x threshold to snap-turn
const SNAP_RELEASE = 0.3;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export class XRManager {
  /** @param {import('../scene/SceneManager.js').SceneManager} sceneManager */
  constructor(sceneManager) {
    this.sceneManager = sceneManager || null;

    this._mode = 'none'; // 'none' | 'vr' | 'mr'
    this._session = null;
    this._cbs = new Set();

    this._vrSupported = null;
    this._arSupported = null;
    this._supported =
      typeof navigator !== 'undefined' && !!(navigator && navigator.xr);

    // XR runtime (built lazily on first enter).
    this._rig = null;
    this._controllers = [];
    this._grips = [];
    this._lasers = [];
    this._leftIndex = null;
    this._rightIndex = null;
    this._menu = null;
    this._raycaster = null;
    this._tmpMatrix = null;
    this._unsubFrame = null;

    // VR locomotion state.
    this._teleportMarker = null;
    this._aiming = false;
    this._teleportTarget = null;
    this._snapPrimed = false;

    // MR state.
    this._reticle = null;
    this._hitTestSource = null;
    this._lastHitResult = null;
    this._anchor = null;
    this._anchorsSupported = false;
    this._placement = null;
    this._shadow = null;
    this._needFallbackPlace = false;
    this._characterObjRef = null;
    this._charParent = null;
    this._apartmentObjRef = null;
    this._apartmentWasVisible = true;
    this._bgSaved = undefined;
    this._clearAlphaSaved = undefined;
    this._poseSnapshot = null;
    this._poseEngineRef = null;

    // Restore the desktop camera on exit.
    this._camSnapshot = null;

    // Per-frame scratch (avoid allocations in the loop).
    this._vA = new THREE.Vector3();
    this._vB = new THREE.Vector3();
    this._q = new THREE.Quaternion();
    this._axisY = new THREE.Vector3(0, 1, 0);
  }

  // --- feature detection (REAL — unchanged) ----------------------------------
  get supported() {
    return this._supported;
  }

  async init() {
    const vr = await this.isVRSupported();
    const mr = await this.isARSupported();
    return { supported: this._supported, vr, mr };
  }

  async isVRSupported() {
    if (this._vrSupported !== null) return this._vrSupported;
    this._vrSupported = await this._probe('immersive-vr');
    return this._vrSupported;
  }

  async isARSupported() {
    if (this._arSupported !== null) return this._arSupported;
    this._arSupported = await this._probe('immersive-ar');
    return this._arSupported;
  }

  async _probe(sessionMode) {
    if (!this._supported || !navigator.xr.isSessionSupported) return false;
    try {
      return !!(await navigator.xr.isSessionSupported(sessionMode));
    } catch {
      return false;
    }
  }

  // --- mode + events (REAL) --------------------------------------------------
  get mode() {
    return this._mode;
  }

  onModeChange(cb) {
    if (typeof cb !== 'function') return () => {};
    this._cbs.add(cb);
    return () => this._cbs.delete(cb);
  }

  _setMode(mode) {
    if (mode === this._mode) return;
    this._mode = mode;
    if (this._menu && mode !== 'none') this._menu.setMode(mode);
    for (const cb of this._cbs) {
      try {
        cb(mode);
      } catch (err) {
        console.warn('[XRManager] onModeChange listener threw:', err);
      }
    }
  }

  // --- convenient accessors --------------------------------------------------
  get _renderer() {
    return this.sceneManager && this.sceneManager.renderer;
  }
  get _scene() {
    return this.sceneManager && this.sceneManager.scene;
  }
  get _camera() {
    return this.sceneManager && this.sceneManager.camera;
  }
  get _controls() {
    return this.sceneManager && this.sceneManager.controls;
  }

  /**
   * Resolve the rest of the app from window.slavex (how main.js exposes it), with
   * a scene-graph fallback for the named apartment / character objects. Called at
   * enter-time (everything is wired by then), never at construction.
   */
  _refs() {
    const sx = (typeof window !== 'undefined' && window.slavex) || {};
    const scene = this._scene;
    const apartmentObj =
      (sx.apartment && sx.apartment.object3D) ||
      (scene && scene.getObjectByName('Apartment')) ||
      null;
    const character = sx.characterManager || null;
    const characterObj =
      (character && character.object3D) ||
      (scene && scene.getObjectByName('CharacterManager')) ||
      null;
    return {
      apartmentObj,
      character,
      characterObj,
      poseEngine: sx.poseEngine || null,
      input: sx.input || null,
      apartment: sx.apartment || null,
    };
  }

  // ===========================================================================
  // session entry
  // ===========================================================================
  async enterVR() {
    return this._enter('vr');
  }

  async enterMR() {
    return this._enter('mr');
  }

  /** Switch VR <-> MR (ends the current session, starts the other). */
  async toggleMode() {
    if (this._mode === 'vr') return this.enterMR();
    if (this._mode === 'mr') return this.enterVR();
    return false;
  }

  async _enter(targetMode) {
    if (!this._supported) {
      console.warn('[XRManager] WebXR not available in this browser.');
      return false;
    }
    // Switching: end the active session first (so requestSession can run).
    if (this._mode !== 'none') {
      if (this._mode === targetMode) return true;
      await this.exitXR();
    }

    const isMR = targetMode === 'mr';
    const sessionMode = isMR ? 'immersive-ar' : 'immersive-vr';
    const opts = isMR
      ? {
          requiredFeatures: ['local-floor'],
          optionalFeatures: [
            'hit-test',
            'anchors',
            'plane-detection',
            'mesh-detection',
            'dom-overlay',
            'hand-tracking',
          ],
        }
      : { optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'] };

    // AR text entry: composite the page DOM over passthrough so the hidden text
    // field (InputManager) can summon the Quest system keyboard.
    if (isMR && typeof document !== 'undefined') {
      const input = this._refs().input;
      if (input && input.textEntryElement) {
        /* ensures the element is built and in the body */
      }
      opts.domOverlay = { root: document.body };
    }

    let session;
    try {
      session = await navigator.xr.requestSession(sessionMode, opts);
    } catch (err) {
      console.warn(`[XRManager] requestSession('${sessionMode}') failed:`, err);
      return false;
    }

    try {
      await this._ensureXR();
      this._pendingMode = targetMode;
      const r = this._renderer;
      r.xr.setReferenceSpaceType('local-floor');
      r.xr.enabled = true;
      await r.xr.setSession(session);
    } catch (err) {
      console.warn('[XRManager] failed to start the XR session:', err);
      try {
        await session.end();
      } catch {
        /* ignore */
      }
      if (this._renderer) this._renderer.xr.enabled = false;
      return false;
    }

    this._session = session;
    this._ended = false;
    session.addEventListener('end', () => this._onSessionEnd());

    this._beginCommon(targetMode);
    if (isMR) this._beginMR(session);
    else this._beginVR();

    this._setMode(targetMode);
    return true;
  }

  /** End the active session (the 'end' event runs cleanup). Awaitable. */
  async exitXR() {
    if (this._mode === 'none' && !this._session) return;
    const s = this._session;
    if (s) {
      try {
        await s.end();
      } catch {
        /* ignore — 'end' handler still restores state */
      }
    }
  }

  // ===========================================================================
  // one-time XR object setup (rig, controllers, lasers, menu)
  // ===========================================================================
  async _ensureXR() {
    if (!this._rig) {
      this._rig = new THREE.Group();
      this._rig.name = 'xrRig';
      this._raycaster = new THREE.Raycaster();
      this._tmpMatrix = new THREE.Matrix4();

      // Controller model factory is optional (needs a GLTF loader + online
      // profiles). If it can't load we still get full controller lasers.
      let factory = null;
      try {
        if (!_ControllerModelFactory) {
          ({ XRControllerModelFactory: _ControllerModelFactory } = await import(
            'three/addons/webxr/XRControllerModelFactory.js'
          ));
        }
        factory = new _ControllerModelFactory();
      } catch (err) {
        console.warn('[XRManager] controller models unavailable; using ray lasers only.', err);
      }

      const r = this._renderer;
      for (let i = 0; i < 2; i++) {
        const controller = r.xr.getController(i);
        controller.userData.index = i;
        controller.add(this._makeLaser());
        controller.addEventListener('connected', (e) => this._onControllerConnected(i, e));
        controller.addEventListener('disconnected', () => this._onControllerDisconnected(i));
        controller.addEventListener('select', () => this._onSelect(i));
        controller.addEventListener('squeezestart', () => this._onSqueeze(i));
        this._rig.add(controller);
        this._controllers[i] = controller;

        const grip = r.xr.getControllerGrip(i);
        if (factory) {
          try {
            grip.add(factory.createControllerModel(grip));
          } catch {
            /* ignore — laser is enough */
          }
        }
        this._rig.add(grip);
        this._grips[i] = grip;
      }
    }
    this._ensureMenu();
  }

  _ensureMenu() {
    if (this._menu) return this._menu;
    const input = this._refs().input;
    this._menu = new XRMenu({
      input,
      onSwitchMode: () => this.toggleMode(),
      onExit: () => this.exitXR(),
      onType: () => this._onType(),
      onToggleVoice: () => this._toggleVoice(),
    });
    return this._menu;
  }

  // ===========================================================================
  // begin / end (common)
  // ===========================================================================
  _beginCommon(targetMode) {
    const scene = this._scene;
    const cam = this._camera;
    const controls = this._controls;

    // Snapshot the desktop view so exit restores it exactly.
    this._camSnapshot = {
      pos: cam.position.clone(),
      quat: cam.quaternion.clone(),
      target: controls ? controls.target.clone() : new THREE.Vector3(),
    };
    if (controls) controls.enabled = false;

    // Player rig holds the XR camera + controllers; three composes the headset
    // pose with the rig's world matrix, so moving the rig moves the player.
    this._rig.position.set(0, 0, 0);
    this._rig.rotation.set(0, 0, 0);
    scene.add(this._rig);
    this._rig.add(cam);

    this.sceneManager.setXRRendering(true);
    this._unsubFrame = this.sceneManager.onXRFrame((dt, frame) => this._onFrame(dt, frame));

    // Show the wrist command panel (camera-locked until a left controller binds it).
    this._leftIndex = null;
    this._rightIndex = null;
    this._placeMenuOnCamera();
    this._menu.setMode(targetMode);
    this._menu.commandPanel.mesh.visible = true;

    this._poseEngineRef = this._refs().poseEngine;
  }

  _onSessionEnd() {
    if (this._ended) return;
    this._ended = true;

    const wasMR = this._mode === 'mr' || !!this._placement;

    if (this._unsubFrame) {
      this._unsubFrame();
      this._unsubFrame = null;
    }
    this.sceneManager.setXRRendering(false);
    const r = this._renderer;
    if (r) r.xr.enabled = false;

    // Restore the desktop camera + controls.
    const scene = this._scene;
    const cam = this._camera;
    const controls = this._controls;
    if (this._rig) {
      this._rig.remove(cam);
      scene.remove(this._rig);
    }
    if (this._menu) {
      // Detach the wrist panel from the (now-removed) controller/camera.
      this._menu.hideKeyboard();
      const panel = this._menu.commandPanel.mesh;
      if (panel.parent) panel.parent.remove(panel);
      panel.visible = false;
    }
    if (this._camSnapshot) {
      cam.position.copy(this._camSnapshot.pos);
      cam.quaternion.copy(this._camSnapshot.quat);
      if (controls) {
        controls.target.copy(this._camSnapshot.target);
        controls.enabled = true;
        controls.update();
      }
      this._camSnapshot = null;
    }

    if (wasMR) this._teardownMR();

    // Hide VR helpers.
    if (this._teleportMarker) this._teleportMarker.visible = false;
    this._aiming = false;
    this._teleportTarget = null;

    // Resume normal (windowed) sizing.
    try {
      this.sceneManager._resize();
    } catch {
      /* ignore */
    }

    this._session = null;
    this._hitTestSource = null;
    this._lastHitResult = null;
    this._anchor = null;
    this._setMode('none');
  }

  // ===========================================================================
  // VR
  // ===========================================================================
  _beginVR() {
    // Apartment stays visible; background/passthrough untouched.
    this._rig.position.set(VR_STAND.x, 0, VR_STAND.z);
    this._rig.rotation.y = VR_STAND.yaw;
    this._ensureTeleportMarker();
    this._teleportMarker.visible = false;
  }

  _updateLocomotion(_dt) {
    if (this._leftIndex == null && this._rightIndex == null) return;

    // Teleport: push the LEFT thumbstick forward to aim, release to commit.
    const ls = this._stick(this._gamepad('left'));
    if (ls.y < -TELEPORT_PUSH && this._leftIndex != null) {
      this._aiming = true;
      this._setRayFromController(this._controllers[this._leftIndex]);
      const pt = this._rayFloorPoint();
      if (pt) {
        this._teleportMarker.visible = true;
        this._teleportMarker.position.set(pt.x, 0.02, pt.z);
        this._teleportTarget = pt;
      } else {
        this._teleportMarker.visible = false;
        this._teleportTarget = null;
      }
    } else if (this._aiming) {
      this._aiming = false;
      this._teleportMarker.visible = false;
      if (this._teleportTarget) this._teleportTo(this._teleportTarget);
      this._teleportTarget = null;
    }

    // Snap-turn: flick the RIGHT thumbstick left/right (comfort locomotion).
    const rs = this._stick(this._gamepad('right'));
    if (Math.abs(rs.x) > SNAP_PUSH) {
      if (!this._snapPrimed) {
        this._snapPrimed = true;
        this._snapTurn(rs.x > 0 ? -SNAP_TURN_RAD : SNAP_TURN_RAD);
      }
    } else if (Math.abs(rs.x) < SNAP_RELEASE) {
      this._snapPrimed = false;
    }
  }

  _teleBounds() {
    const apt = this._refs().apartment;
    const b = apt && apt.walkableBounds ? apt.walkableBounds : FALLBACK_BOUNDS;
    return {
      minX: b.minX + 0.3,
      maxX: b.maxX - 0.3,
      minZ: b.minZ + 0.3,
      maxZ: b.maxZ - 0.3,
    };
  }

  /** Intersect the current raycaster ray with the floor plane (y = 0). */
  _rayFloorPoint() {
    const ray = this._raycaster.ray;
    if (ray.direction.y >= -1e-4) return null; // not pointing down
    const t = -ray.origin.y / ray.direction.y;
    if (t <= 0 || !Number.isFinite(t)) return null;
    const x = ray.origin.x + ray.direction.x * t;
    const z = ray.origin.z + ray.direction.z * t;
    const b = this._teleBounds();
    return { x: clamp(x, b.minX, b.maxX), z: clamp(z, b.minZ, b.maxZ) };
  }

  _teleportTo(pt) {
    const head = this._camera.getWorldPosition(this._vA);
    this._rig.position.x += pt.x - head.x;
    this._rig.position.z += pt.z - head.z;
  }

  /** Rotate the rig about the user's head so the view turns without translating. */
  _snapTurn(rad) {
    const head = this._camera.getWorldPosition(this._vA).clone();
    this._q.setFromAxisAngle(this._axisY, rad);
    const off = this._vB.set(this._rig.position.x - head.x, 0, this._rig.position.z - head.z);
    off.applyQuaternion(this._q);
    this._rig.position.x = head.x + off.x;
    this._rig.position.z = head.z + off.z;
    this._rig.rotation.y += rad;
  }

  _ensureTeleportMarker() {
    if (this._teleportMarker) return this._teleportMarker;
    const geo = new THREE.RingGeometry(0.16, 0.24, 36).rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x36d399,
      transparent: true,
      opacity: 0.85,
      toneMapped: false,
      depthWrite: false,
    });
    const m = new THREE.Mesh(geo, mat);
    m.name = 'xrTeleportMarker';
    m.visible = false;
    this._scene.add(m);
    this._teleportMarker = m;
    return m;
  }

  // ===========================================================================
  // MR (immersive-ar passthrough)
  // ===========================================================================
  _beginMR(session) {
    const r = this._renderer;
    const scene = this._scene;
    const { apartmentObj, characterObj, poseEngine } = this._refs();

    // See-through: clear with alpha 0 and drop the sky background so the Quest
    // compositor shows the real room.
    this._bgSaved = scene.background;
    this._clearAlphaSaved = r.getClearAlpha();
    scene.background = null;
    r.setClearAlpha(0);

    // Hide the whole virtual apartment — only the man should appear in the room.
    if (apartmentObj) {
      this._apartmentObjRef = apartmentObj;
      this._apartmentWasVisible = apartmentObj.visible;
      apartmentObj.visible = false;
    }

    // Put the character under a placement group we move to the chosen real spot.
    // The PoseEngine keeps writing his transform in this group's local frame, so
    // he can still walk/sit/etc. relative to where you placed him.
    if (characterObj) {
      this._characterObjRef = characterObj;
      this._charParent = characterObj.parent || scene;
      this._placement = new THREE.Group();
      this._placement.name = 'xrPlacement';
      scene.add(this._placement);
      this._placement.add(characterObj);
      this._shadow = this._makeContactShadow();
      this._placement.add(this._shadow);
    }

    // Stand him cleanly at his local origin facing the user; restore on exit.
    if (poseEngine) {
      this._poseSnapshot =
        typeof poseEngine.serialize === 'function' ? poseEngine.serialize() : null;
      if (typeof poseEngine.restore === 'function') {
        poseEngine.restore({ root: { x: 0, y: 0, z: 0, faceDeg: 0 }, pose: {} });
      }
    }

    // Reticle + hit-test + (optional) anchors.
    this._ensureReticle();
    this._reticle.visible = false;
    this._hitTestSource = null;
    this._lastHitResult = null;
    this._anchor = null;
    this._needFallbackPlace = true;

    const feats = session.enabledFeatures || null;
    this._anchorsSupported = !feats || feats.includes('anchors');
    const hitOK = !feats || feats.includes('hit-test');
    if (hitOK && typeof session.requestHitTestSource === 'function') {
      session
        .requestReferenceSpace('viewer')
        .then((vs) => session.requestHitTestSource({ space: vs }))
        .then((src) => {
          if (this._mode === 'mr') this._hitTestSource = src;
          else if (src && src.cancel) src.cancel();
        })
        .catch((err) => console.warn('[XRManager] hit-test unavailable:', err));
    }
  }

  _teardownMR() {
    const scene = this._scene;
    const r = this._renderer;

    if (this._bgSaved !== undefined) scene.background = this._bgSaved;
    if (this._clearAlphaSaved !== undefined && r) r.setClearAlpha(this._clearAlphaSaved);
    this._bgSaved = undefined;
    this._clearAlphaSaved = undefined;

    if (this._apartmentObjRef) {
      this._apartmentObjRef.visible = this._apartmentWasVisible !== false;
      this._apartmentObjRef = null;
    }

    // Reparent the character back to its original parent (scene), then drop the
    // placement group, and restore his pre-MR pose/position.
    if (this._characterObjRef && this._charParent) {
      this._charParent.add(this._characterObjRef);
    }
    if (this._placement) {
      scene.remove(this._placement);
      this._placement = null;
    }
    if (this._shadow) {
      this._disposeObject(this._shadow);
      this._shadow = null;
    }
    this._characterObjRef = null;
    this._charParent = null;

    if (this._reticle) this._reticle.visible = false;

    const pe = this._poseEngineRef || this._refs().poseEngine;
    if (pe && this._poseSnapshot && typeof pe.restore === 'function') {
      pe.restore(this._poseSnapshot);
    }
    this._poseSnapshot = null;
    this._needFallbackPlace = false;
  }

  /** Place the man where the reticle points (or a fixed spot if no hit-test). */
  _placeCharacter() {
    if (!this._placement) return;
    const pos = this._vA.setFromMatrixPosition(this._reticle.matrix).clone();
    this._placement.position.copy(pos);
    this._faceUser(pos);

    // Anchor the placement so it stays put as tracking refines.
    this._anchor = null;
    if (
      this._anchorsSupported &&
      this._lastHitResult &&
      typeof this._lastHitResult.createAnchor === 'function'
    ) {
      this._lastHitResult.createAnchor().then(
        (a) => {
          this._anchor = a || null;
        },
        () => {
          /* anchors best-effort */
        }
      );
    }
  }

  /** Yaw the placement group so the man faces the user. */
  _faceUser(pos) {
    const cam = this._camera.getWorldPosition(this._vB);
    this._placement.rotation.y = Math.atan2(cam.x - pos.x, cam.z - pos.z);
  }

  _placeInFrontFallback() {
    if (!this._placement) return;
    const cam = this._camera.getWorldPosition(this._vA).clone();
    const fwd = this._camera.getWorldDirection(this._vB);
    fwd.y = 0;
    if (fwd.lengthSq() < 1e-5) fwd.set(0, 0, -1);
    fwd.normalize();
    const px = cam.x + fwd.x * 1.5;
    const pz = cam.z + fwd.z * 1.5;
    this._placement.position.set(px, 0, pz);
    this._placement.rotation.y = Math.atan2(cam.x - px, cam.z - pz);
  }

  _ensureReticle() {
    if (this._reticle) return this._reticle;
    const geo = new THREE.RingGeometry(0.07, 0.11, 32).rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x7c6cff,
      transparent: true,
      opacity: 0.9,
      toneMapped: false,
      depthWrite: false,
    });
    const m = new THREE.Mesh(geo, mat);
    m.name = 'xrReticle';
    m.matrixAutoUpdate = false; // we set .matrix from the hit-test pose each frame
    m.visible = false;
    this._scene.add(m);
    this._reticle = m;
    return m;
  }

  _makeContactShadow() {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(128, 128, 8, 128, 128, 124);
    g.addColorStop(0, 'rgba(0,0,0,0.5)');
    g.addColorStop(0.7, 'rgba(0,0,0,0.18)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    });
    const geo = new THREE.PlaneGeometry(0.9, 0.9).rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, mat);
    m.position.y = 0.012;
    m.renderOrder = 1;
    m.name = 'xrContactShadow';
    return m;
  }

  // ===========================================================================
  // per-frame (registered with SceneManager.onXRFrame)
  // ===========================================================================
  _onFrame(dt, frame) {
    if (this._mode === 'none') return;

    this._updatePointers();

    if (this._mode === 'mr') this._updateMR(frame);
    else this._updateLocomotion(dt);

    if (this._menu) this._menu.update(dt, this._camera);
  }

  /** Raycast both controllers against the menu; update lasers + hover. */
  _updatePointers() {
    if (!this._menu) return;
    let hovered = null;
    for (let i = 0; i < this._controllers.length; i++) {
      const c = this._controllers[i];
      if (!c) continue;
      const laser = c.children.find((o) => o.userData && o.userData.line);
      const hit = this._raycastMenu(c);
      const dist = hit ? hit.distance : 1.2;
      if (laser) this._setLaserLength(laser, dist, !!hit);
      if (hit && (!hovered || hit.distance < hovered.distance)) hovered = hit;
    }
    for (const p of this._menu.panels) {
      if (hovered && hovered.panel === p) p.setHoverByUV(hovered.uv);
      else p.clearHover();
    }
  }

  _updateMR(frame) {
    if (!frame) return;
    const r = this._renderer;
    const refSpace = r.xr.getReferenceSpace();
    if (!refSpace) return;

    // First MR frame: drop the man in front of the user until they place him.
    if (this._needFallbackPlace) {
      this._needFallbackPlace = false;
      this._placeInFrontFallback();
    }

    // Hit-test reticle.
    if (this._hitTestSource && this._reticle) {
      const results = frame.getHitTestResults(this._hitTestSource);
      if (results.length) {
        const pose = results[0].getPose(refSpace);
        if (pose) {
          this._reticle.visible = true;
          this._reticle.matrix.fromArray(pose.transform.matrix);
          this._lastHitResult = results[0];
        }
      } else {
        this._reticle.visible = false;
        this._lastHitResult = null;
      }
    }

    // Keep the placement on its anchor (stable as tracking refines).
    if (this._anchor && this._anchor.anchorSpace && this._placement) {
      const ap = frame.getPose(this._anchor.anchorSpace, refSpace);
      if (ap) {
        this._placement.position.set(
          ap.transform.position.x,
          ap.transform.position.y,
          ap.transform.position.z
        );
      }
    }

    // Soft contact shadow tracks the man's feet (his local root in the group).
    if (this._shadow && this._poseEngineRef && this._poseEngineRef.root) {
      const root = this._poseEngineRef.root;
      this._shadow.position.set(root.x, 0.012, root.z);
    }
  }

  // ===========================================================================
  // controllers + raycasting
  // ===========================================================================
  _onControllerConnected(i, e) {
    const c = this._controllers[i];
    if (!c) return;
    const hand = e && e.data ? e.data.handedness : null;
    c.userData.handedness = hand;
    c.userData.gamepad = e && e.data ? e.data.gamepad : null;
    c.userData.inputSource = e ? e.data : null;

    if (hand === 'left') {
      this._leftIndex = i;
      this._attachMenuToGrip(i);
    } else if (hand === 'right') {
      this._rightIndex = i;
    } else if (this._leftIndex == null) {
      // Unknown handedness: still give the panel a home.
      this._leftIndex = i;
      this._attachMenuToGrip(i);
    }
  }

  _onControllerDisconnected(i) {
    const c = this._controllers[i];
    if (c) {
      c.userData.gamepad = null;
      c.userData.handedness = null;
    }
    if (this._leftIndex === i) {
      this._leftIndex = null;
      this._placeMenuOnCamera(); // fall back to a head-locked panel
    }
    if (this._rightIndex === i) this._rightIndex = null;
  }

  _attachMenuToGrip(i) {
    const menu = this._ensureMenu();
    const grip = this._grips[i];
    const panel = menu.commandPanel.mesh;
    grip.add(panel);
    panel.position.set(0, 0.05, -0.09);
    panel.rotation.set(-1.05, 0, 0); // tilt the wrist panel toward the face
    panel.scale.setScalar(0.62);
    panel.visible = this._mode !== 'none';
  }

  _placeMenuOnCamera() {
    const menu = this._ensureMenu();
    const panel = menu.commandPanel.mesh;
    this._camera.add(panel);
    panel.position.set(0, -0.18, -0.55);
    panel.rotation.set(-0.32, 0, 0);
    panel.scale.setScalar(0.5);
    panel.visible = this._mode !== 'none';
  }

  _onSqueeze(_i) {
    if (!this._menu) return;
    const m = this._menu.commandPanel.mesh;
    m.visible = !m.visible;
  }

  _onSelect(i) {
    const c = this._controllers[i];
    if (!c) return;
    // 1) In-headset UI takes priority.
    const hit = this._raycastMenu(c);
    if (hit) {
      hit.panel.selectAtUV(hit.uv);
      return;
    }
    // 2) MR placement (when the reticle is on a real surface).
    if (this._mode === 'mr' && this._reticle && this._reticle.visible) {
      this._placeCharacter();
    }
  }

  _raycastMenu(controller) {
    if (!this._menu) return null;
    const meshes = this._menu.panels.map((p) => p.mesh).filter((m) => m.visible);
    if (!meshes.length) return null;
    this._setRayFromController(controller);
    const hits = this._raycaster.intersectObjects(meshes, false);
    if (!hits.length) return null;
    const h = hits[0];
    const panel = h.object.userData.panel;
    if (!panel || !h.uv) return null;
    return { panel, uv: h.uv, distance: h.distance, point: h.point };
  }

  _setRayFromController(c) {
    this._tmpMatrix.identity().extractRotation(c.matrixWorld);
    this._raycaster.ray.origin.setFromMatrixPosition(c.matrixWorld);
    this._raycaster.ray.direction.set(0, 0, -1).applyMatrix4(this._tmpMatrix).normalize();
  }

  _makeLaser() {
    const group = new THREE.Group();
    group.name = 'laser';
    const g = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, -1),
    ]);
    const line = new THREE.Line(
      g,
      new THREE.LineBasicMaterial({ color: 0x7c6cff, transparent: true, opacity: 0.6, toneMapped: false })
    );
    line.scale.z = 1.2;
    const cursor = new THREE.Mesh(
      new THREE.SphereGeometry(0.01, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xb06cff, toneMapped: false })
    );
    cursor.position.set(0, 0, -1.2);
    cursor.visible = false;
    group.add(line, cursor);
    group.userData = { line, cursor };
    return group;
  }

  _setLaserLength(laser, dist, hit) {
    const { line, cursor } = laser.userData;
    line.scale.z = Math.max(0.02, dist);
    cursor.position.set(0, 0, -dist);
    cursor.visible = !!hit;
  }

  // ===========================================================================
  // in-headset UI actions
  // ===========================================================================
  _onType() {
    if (this._mode === 'mr') {
      // AR: prefer the dom-overlay text field (Quest system keyboard).
      const input = this._refs().input;
      if (input && typeof input.openTextEntry === 'function') {
        input.openTextEntry();
        return;
      }
    }
    // VR (or no DOM text entry): use the in-VR keyboard.
    if (this._menu) this._menu.showKeyboard(this._scene, this._camera);
  }

  _toggleVoice() {
    const input = this._refs().input;
    if (!input) return false;
    try {
      if (input.voiceListening) {
        input.stopVoice();
        return false;
      }
      if (!input.voiceSupported) {
        console.warn('[XRManager] voice not supported in this headset browser.');
        return false;
      }
      input.startVoice();
      return true;
    } catch (err) {
      console.warn('[XRManager] toggle voice failed:', err);
      return false;
    }
  }

  // --- utils -----------------------------------------------------------------
  _gamepad(hand) {
    const idx = hand === 'left' ? this._leftIndex : this._rightIndex;
    const c = idx != null ? this._controllers[idx] : null;
    return c && c.userData && c.userData.gamepad ? c.userData.gamepad : null;
  }

  _stick(gp) {
    if (!gp || !gp.axes) return { x: 0, y: 0 };
    const a = gp.axes;
    // xr-standard: axes[2],[3] = thumbstick; [0],[1] = touchpad (fallback).
    const x = a.length >= 4 ? a[2] : a[0] || 0;
    const y = a.length >= 4 ? a[3] : a[1] || 0;
    return { x: x || 0, y: y || 0 };
  }

  _disposeObject(obj) {
    obj.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          if (m.map) m.map.dispose();
          m.dispose();
        }
      }
    });
  }
}
