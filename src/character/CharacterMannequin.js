// =============================================================================
// CharacterMannequin.js  —  the DEFAULT body and the precision guarantee.
// =============================================================================
// Builds the THREE.Object3D joint hierarchy DIRECTLY from rig.js (parent before
// child; each joint node carries its rest offset as position and its rest euler
// as rotation). Because the skeleton is generated from the same data the brain
// and PoseEngine reason about, the mannequin is exact by construction — every
// canonical rotation maps 1:1 to a joint node rotation.
//
// Visually it is a clean, modern "artist's mannequin / soft-robot": matte light
// shells, metallic ball joints at the articulations, a rounded torso, an
// egg-shaped head with a dark visor that reads its facing, and hands whose
// individual finger segments are visible so finger commands read.
//
// Canonical interface (model-agnostic — shared with CharacterHuman + the manager):
//   object3D                         THREE.Object3D root (add to scene)
//   joints                           { [name]: THREE.Object3D }
//   getJoint(name) / hasJoint(name)
//   setCanonicalRotation(name,[x,y,z])  absolute LOCAL euler DEGREES, order XYZ
//   update(dt)                       NO-OP (the PoseEngine drives all motion)
// =============================================================================

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { JOINTS } from './rig.js';

const D2R = Math.PI / 180;

// Joints that read better with a visible spherical ball at the pivot (the
// classic articulated-mannequin look). Torso segments and toes are skipped — the
// rounded shells already cover those pivots.
const BALL_JOINTS = new Set([
  'Neck',
  'LeftShoulder', 'LeftUpperArm', 'LeftForearm', 'LeftHand',
  'RightShoulder', 'RightUpperArm', 'RightForearm', 'RightHand',
  'LeftUpLeg', 'LeftLeg', 'LeftFoot',
  'RightUpLeg', 'RightLeg', 'RightFoot',
]);

const isFinger = (name) => /(?:Thumb|Index|Middle|Ring|Pinky)\d$/.test(name);

export class CharacterMannequin {
  /** @param {{palette?:object}} [opts] */
  constructor(opts = {}) {
    this.object3D = new THREE.Group();
    this.object3D.name = 'CharacterMannequin';

    /** @type {Record<string, THREE.Object3D>} */
    this.joints = {};
    /** @type {THREE.Mesh[]} all generated meshes (for disposal). */
    this._meshes = [];

    this._makeMaterials(opts.palette);
    this._build();
  }

  // ---------------------------------------------------------------------------
  _makeMaterials(palette = {}) {
    const p = {
      body: 0xeceae4, // matte light shell
      joint: 0x9aa1ad, // metallic ball joints
      accent: 0x2f6df6, // modern blue accent
      visor: 0x12151d, // dark face visor
      ...palette,
    };
    this._bodyMat = new THREE.MeshStandardMaterial({ color: p.body, roughness: 0.5, metalness: 0.15 });
    this._jointMat = new THREE.MeshStandardMaterial({ color: p.joint, roughness: 0.42, metalness: 0.4 });
    this._accentMat = new THREE.MeshStandardMaterial({ color: p.accent, roughness: 0.4, metalness: 0.25 });
    this._visorMat = new THREE.MeshStandardMaterial({ color: p.visor, roughness: 0.22, metalness: 0.35 });
    this._mats = [this._bodyMat, this._jointMat, this._accentMat, this._visorMat];
  }

  // ---------------------------------------------------------------------------
  _build() {
    for (const j of JOINTS) {
      const node = new THREE.Object3D();
      node.name = j.name;
      node.position.fromArray(j.offset);
      node.rotation.set(j.rest[0] * D2R, j.rest[1] * D2R, j.rest[2] * D2R, 'XYZ');

      const parent = j.parent ? this.joints[j.parent] : this.object3D;
      parent.add(node);
      this.joints[j.name] = node;

      this._decorate(j, node);
    }
  }

  /** Attach the visual shell(s) for one joint to its node. */
  _decorate(j, node) {
    // Ball joint at the pivot (articulation) for limbs + fingers.
    const ballR = this._ballRadius(j);
    if (ballR > 0) {
      const ball = new THREE.Mesh(new THREE.SphereGeometry(ballR, 16, 12), this._jointMat);
      this._place(ball, node);
    }

    const mesh = this._makeBoneMesh(j);
    if (mesh) this._place(mesh, node);

    if (j.name === 'Head') this._decorateHead(node);
    if (j.name === 'Chest') this._decorateChest(node);
  }

  _ballRadius(j) {
    if (isFinger(j.name)) return 0.013; // knuckle
    if (!BALL_JOINTS.has(j.name)) return 0;
    const r = j.geo?.type === 'capsule' ? j.geo.size.radius : 0.045;
    return r * 1.18;
  }

  /** Main bone shell: capsule limbs, rounded boxes for torso/hands/feet, sphere head. */
  _makeBoneMesh(j) {
    const { type, size } = j.geo;
    let geom;
    let halfY;
    let mat = this._bodyMat;

    if (type === 'capsule') {
      const r = size.radius;
      const len = size.length;
      geom = new THREE.CapsuleGeometry(r, len, 8, 18);
      halfY = len / 2 + r;
    } else if (type === 'sphere') {
      const r = size.radius;
      geom = new THREE.SphereGeometry(r, 24, 18);
      halfY = r;
    } else {
      // box: y is the bone-length axis (local +Y). Render as a rounded box.
      const [sx, sy, sz] = size;
      const radius = Math.min(0.25 * Math.min(sx, sy, sz), 0.05);
      geom = new RoundedBoxGeometry(sx, sy, sz, 4, radius);
      halfY = sy / 2;
    }

    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.y = halfY;
    return mesh;
  }

  /** Egg-shaped head + dark visor (front, +Z) so the figure's facing is obvious. */
  _decorateHead(node) {
    // The base sphere is already added by _makeBoneMesh at y = r (0.12).
    const cy = 0.12;
    // Slightly squash to an egg shape by scaling the head's base sphere mesh.
    const baseSphere = node.children.find((c) => c.isMesh && c.geometry?.type === 'SphereGeometry');
    if (baseSphere) baseSphere.scale.set(0.94, 1.08, 1.0);

    // Visor band across the front.
    const visor = new THREE.Mesh(new RoundedBoxGeometry(0.17, 0.05, 0.05, 3, 0.02), this._visorMat);
    visor.position.set(0, cy + 0.012, 0.085);
    this._place(visor, node);

    // Two subtle accent "eye" dots on the visor.
    for (const sx of [-0.045, 0.045]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 10), this._accentMat);
      eye.position.set(sx, cy + 0.014, 0.116);
      this._place(eye, node);
    }
  }

  /** Subtle accent emblem on the chest (front, +Z) — modern flair + facing cue. */
  _decorateChest(node) {
    const emblem = new THREE.Mesh(new THREE.SphereGeometry(0.028, 18, 14), this._accentMat);
    emblem.scale.set(1, 1.3, 0.4);
    emblem.position.set(0, 0.12, 0.1);
    this._place(emblem, node);
  }

  _place(mesh, node) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    node.add(mesh);
    this._meshes.push(mesh);
  }

  // ---------------------------------------------------------------------------
  // Canonical interface
  // ---------------------------------------------------------------------------
  /** @returns {THREE.Object3D|undefined} */
  getJoint(name) {
    return this.joints[name];
  }

  /** @returns {boolean} */
  hasJoint(name) {
    return !!this.joints[name];
  }

  /**
   * Apply an ABSOLUTE local rotation to a joint (degrees, order XYZ). Unknown
   * joint names are ignored so the manager can broadcast every joint safely.
   * @param {string} name
   * @param {[number,number,number]} euler
   */
  setCanonicalRotation(name, euler) {
    const node = this.joints[name];
    if (!node || !euler) return;
    node.rotation.set(euler[0] * D2R, euler[1] * D2R, euler[2] * D2R, 'XYZ');
  }

  /** Per-frame hook. NO-OP: the PoseEngine owns all motion; we must not fight it. */
  update(_dt) {}

  /** Release GPU resources (optional). */
  dispose() {
    for (const m of this._meshes) m.geometry?.dispose?.();
    for (const m of this._mats) m.dispose?.();
  }
}
