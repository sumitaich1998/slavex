// =============================================================================
// CharacterHuman.js  —  a REAL rigged human GLB driven by the canonical poses.
// =============================================================================
// Loads a humanoid GLB (default public/models/human.glb), maps its skeleton to
// the canonical rig, and drives it through retarget.js so the SAME canonical
// rotations that move the mannequin also move the human. If no usable GLB is
// available (download failed, or it lacks finger/leg bones) the body reports
// isUsable()===false and exposes an empty group — the game runs mannequin-only.
//
// Asset resolution:
//   1. opts.url, else globalThis.CHARACTER_GLB / process.env.CHARACTER_GLB
//   2. else /models/human.glb  (served by Vite from public/)
//
// Hierarchy:  object3D -> fitGroup(scale,pos) -> alignGroup(rot) -> gltf.scene
//   - alignGroup bakes an upright/facing rotation so object3D-local space faces
//     world +Z exactly like the mannequin ("canonical space").
//   - fitGroup scales to ~1.8m tall and drops the feet to y=0.
//   Retargeting is rotation-only, so fitGroup's scale/position never disturb it.
//
// Canonical interface: object3D, ready (Promise), isUsable(),
//   setCanonicalRotation(name,[x,y,z]), update(dt), hasJoint(name).
// =============================================================================

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HumanRetargeter, buildBoneMap, measureUprightAlign } from './retarget.js';

const DEFAULT_URL = '/models/human.glb';
const TARGET_HEIGHT = 1.8; // meters

function resolveUrl(opt) {
  if (opt) return opt;
  try { if (typeof globalThis !== 'undefined' && globalThis.CHARACTER_GLB) return globalThis.CHARACTER_GLB; } catch { /* noop */ }
  try { if (typeof process !== 'undefined' && process.env && process.env.CHARACTER_GLB) return process.env.CHARACTER_GLB; } catch { /* noop */ }
  return DEFAULT_URL;
}

export class CharacterHuman {
  /** @param {{url?:string, targetHeight?:number}} [opts] */
  constructor(opts = {}) {
    this.object3D = new THREE.Group();
    this.object3D.name = 'CharacterHuman';

    this._url = resolveUrl(opts.url);
    this._targetHeight = opts.targetHeight || TARGET_HEIGHT;

    this._usable = false;
    this._boneMap = null;
    this._retargeter = null;
    this._report = null;
    this._skinned = [];
    /** latest canonical pose (name -> [x,y,z] deg). */
    this._canonPose = {};

    // Resolves after the load ATTEMPT (success OR graceful failure).
    this.ready = this._load().then(() => this).catch((err) => {
      console.warn('[CharacterHuman] load failed; mannequin-only fallback:', err?.message || err);
      this._usable = false;
      this._clear();
      return this;
    });
  }

  // ---------------------------------------------------------------------------
  async _load() {
    const loader = new GLTFLoader();
    const gltf = await loader.loadAsync(this._url);
    const scene = gltf.scene || (gltf.scenes && gltf.scenes[0]);
    if (!scene) throw new Error('GLB has no scene');

    // Hierarchy: object3D -> fitGroup -> alignGroup -> scene
    this._fitGroup = new THREE.Group();
    this._fitGroup.name = 'humanFit';
    this._alignGroup = new THREE.Group();
    this._alignGroup.name = 'humanAlign';
    this._alignGroup.add(scene);
    this._fitGroup.add(this._alignGroup);
    this.object3D.add(this._fitGroup);

    scene.traverse((o) => {
      if (o.isSkinnedMesh) { this._skinned.push(o); o.frustumCulled = false; }
      if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
    });
    this._improveMaterials(scene);

    const { boneMap, report, bones } = buildBoneMap(scene);
    this._boneMap = boneMap;
    this._report = report;

    // Inspect the loaded skeleton: log ALL bone names + verify fingers & legs.
    const allNames = bones.map((b) => b.name);
    console.log(`[CharacterHuman] GLB "${this._url}" skeleton (${allNames.length} bones):`, allNames);
    const fingerBoneNames = allNames.filter((n) => /Index1|Thumb1|Middle1|Ring1|Pinky1/.test(n) && /Hand|Finger/i.test(n));
    const legBoneNames = allNames.filter((n) => /(UpLeg|UpperLeg|Leg|Foot|Toe)/i.test(n));
    console.log(
      `[CharacterHuman] mapped=${report.mapped}/51 fingers=${report.hasFingers}(${report.fingerCount}) ` +
      `legs=${report.hasLegs} prefix="${report.prefix}"`,
    );
    console.log('[CharacterHuman] finger root bones:', fingerBoneNames);
    console.log('[CharacterHuman] leg bones:', legBoneNames);
    if (report.missing && report.missing.length) {
      console.log('[CharacterHuman] unmapped canonical joints:', report.missing.join(', '));
    }

    if (!report.hasFingers || !report.hasLegs) {
      throw new Error(`unusable rig (fingers=${report.hasFingers}, legs=${report.hasLegs})`);
    }

    this._alignAndFit(boneMap);

    this.object3D.updateMatrixWorld(true);
    this._retargeter = new HumanRetargeter({ root: scene, boneMap, object3D: this.object3D });
    this._retargeter.apply(this._canonPose); // settle into the latest (default rest) pose
    this._usable = true;
  }

  /**
   * Light-touch material pass so ANY dropped-in GLB shades nicely. A textured
   * PBR avatar (e.g. the bundled Ready Player Me human, with skin/cloth/eye
   * maps) is left essentially as-is; an UNTEXTURED, flat-colored rig (e.g. a
   * bare Mixamo Xbot) instead gets matte, non-metallic, smoothly-shaded skin/
   * cloth materials rather than the odd defaults some exports carry (the Xbot's
   * joints ship at metalness 0.5, which reads as shiny plastic).
   */
  _improveMaterials(scene) {
    const seen = new Set();
    scene.traverse((o) => {
      if (!o.isMesh && !o.isSkinnedMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (!m || seen.has(m.uuid)) continue;
        seen.add(m.uuid);
        if ('envMapIntensity' in m) m.envMapIntensity = 1.0;
        if (m.flatShading) m.flatShading = false;
        const textured = !!(m.map || m.normalMap);
        if (!textured && m.isMeshStandardMaterial) {
          m.metalness = Math.min(m.metalness ?? 0, 0.05); // skin/cloth isn't metal
          if (!(m.roughness >= 0.35 && m.roughness <= 0.92)) m.roughness = 0.72;
        }
        m.needsUpdate = true;
      }
      const g = o.geometry;
      if (g && !g.getAttribute('normal')) g.computeVertexNormals();
    });
  }

  /** Bake the upright/facing rotation, then scale to height and feet-to-floor. */
  _alignAndFit(boneMap) {
    this.object3D.updateMatrixWorld(true);
    const objInv = new THREE.Matrix4().copy(this.object3D.matrixWorld).invert();
    const localPos = (bone) => bone.getWorldPosition(new THREE.Vector3()).applyMatrix4(objInv);

    const hipsP = localPos(boneMap.Hips);
    const upRef = boneMap.Neck || boneMap.Chest || boneMap.Head || boneMap.Spine;
    const upP = localPos(upRef);
    const leftP = localPos(boneMap.LeftUpLeg);
    const rightP = localPos(boneMap.RightUpLeg);

    const align = measureUprightAlign(hipsP, upP, leftP, rightP);
    this._alignGroup.quaternion.copy(align);

    this._fit();
  }

  _fit() {
    const measure = () => {
      this.object3D.updateWorldMatrix(true, true);
      const objInv = new THREE.Matrix4().copy(this.object3D.matrixWorld).invert();
      return new THREE.Box3().setFromObject(this._fitGroup).applyMatrix4(objInv);
    };

    let box = measure();
    const size = new THREE.Vector3();
    box.getSize(size);
    const h = size.y || 1;
    this._fitGroup.scale.setScalar(this._targetHeight / h);

    box = measure();
    const center = new THREE.Vector3();
    box.getCenter(center);
    this._fitGroup.position.x -= center.x;
    this._fitGroup.position.z -= center.z;
    this._fitGroup.position.y -= box.min.y; // feet to y = 0
  }

  _clear() {
    while (this.object3D.children.length) this.object3D.remove(this.object3D.children[0]);
  }

  // ---------------------------------------------------------------------------
  // Canonical interface
  // ---------------------------------------------------------------------------
  /** @returns {boolean} */
  isUsable() {
    return this._usable;
  }

  /** @returns {boolean} whether this body has a bone mapped for the joint. */
  hasJoint(name) {
    return !!(this._boneMap && this._boneMap[name]);
  }

  /**
   * Store the latest absolute local rotation for a joint (degrees). It is applied
   * to the GLB during update() via the retargeter.
   * @param {string} name
   * @param {[number,number,number]} euler
   */
  setCanonicalRotation(name, euler) {
    if (!euler) return;
    const cur = this._canonPose[name];
    if (cur) { cur[0] = euler[0]; cur[1] = euler[1]; cur[2] = euler[2]; }
    else this._canonPose[name] = [euler[0], euler[1], euler[2]];
  }

  /** Run the retarget (and let the skinned meshes follow the bones). */
  update(_dt) {
    if (!this._usable || !this._retargeter) return;
    this._retargeter.apply(this._canonPose);
    for (const sm of this._skinned) sm.skeleton.update();
  }

  /** Optional introspection for the manager / debugging. */
  getReport() {
    return this._report;
  }
}
