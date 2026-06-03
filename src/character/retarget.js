// =============================================================================
// retarget.js  —  drive ANY humanoid GLB skeleton with the canonical rig poses.
// =============================================================================
// The canonical rig (rig.js) and a downloaded GLB skeleton have DIFFERENT rest
// poses and DIFFERENT per-bone local frames. This module makes the SAME canonical
// rotations reproduce the SAME visual posture on the GLB, so the human body is
// driven identically to the mannequin.
//
// Algorithm (per the project contract, hardened for differing rest poses):
//   1. Forward-kinematics over rig.js JOINTS gives each canonical joint's REST
//      world quaternion and, each frame, its POSED world quaternion.
//   2. ONE-TIME rest correction: the GLB usually binds in an A/T-pose while the
//      canonical rest is arms-down. We rotate each mapped GLB bone (swing only)
//      so that, at canonical REST, every GLB bone POINTS exactly where the
//      canonical bone points. This "corrected rest" (restGlbW) is the baseline.
//   3. Per frame: deformation[j] = Qposed_world[j] * Qrest_world[j]^-1 (canonical).
//      target world for the bone = deformation[j] * restGlbW[bone]; then convert
//      to a LOCAL quaternion via the parent's target world and write it.
//
// With the corrected rest, GLB bone DIRECTIONS equal canonical bone directions
// for EVERY pose (proven numerically in tools, not just by eye), which is the
// dominant visual; twist is inherited from the GLB bind (verified by calibration).
//
// All orientation math is done in the human root's LOCAL space ("canonical
// space"): the caller bakes an upright/facing alignment (see measureUprightAlign)
// onto a group inside object3D, so object3D-local already faces world +Z, exactly
// like the mannequin. Positions/scale on outer groups don't affect this math
// (rotation-only retargeting).
// =============================================================================

import * as THREE from 'three';
import { JOINTS, REST_POSE } from './rig.js';

const D2R = Math.PI / 180;
const Y_AXIS = new THREE.Vector3(0, 1, 0);

// ---- canonical -> GLB bone-name (suffix) mapping --------------------------
function buildCanonToGlb() {
  const map = {
    Hips: 'Hips',
    Spine: 'Spine',
    Chest: 'Spine2', // best "chest" bone on a Mixamo/RPM spine chain
    Neck: 'Neck',
    Head: 'Head',
  };
  for (const side of ['Left', 'Right']) {
    map[`${side}Shoulder`] = `${side}Shoulder`;
    map[`${side}UpperArm`] = `${side}Arm`;
    map[`${side}Forearm`] = `${side}ForeArm`;
    map[`${side}Hand`] = `${side}Hand`;
    map[`${side}UpLeg`] = `${side}UpLeg`;
    map[`${side}Leg`] = `${side}Leg`;
    map[`${side}Foot`] = `${side}Foot`;
    map[`${side}Toe`] = `${side}ToeBase`;
    for (const key of ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']) {
      for (let s = 1; s <= 3; s++) {
        map[`${side}${key}${s}`] = `${side}Hand${key}${s}`;
      }
    }
  }
  return map;
}

export const CANON_TO_GLB = buildCanonToGlb();

// ---- canonical primary-child map (the bone's distal "pointing" direction) ---
// A bone "points" toward ONE anatomical child (down the limb / up the spine),
// even when it has several children (the Hips also parent both legs; the Chest
// also parents both clavicles). Relying on the *geometrically longest* child to
// infer a bone's axis is fragile: on some rigs (e.g. the Mixamo Xbot) a leg/
// clavicle is longer than the spine/neck, so the rest-correction aligns the
// WRONG axis to "up" and folds the torso forward (a bad hunch). This explicit,
// anatomy-based map makes the axis model-independent.
function buildCanonPrimaryChild() {
  const m = {
    Hips: 'Spine',
    Spine: 'Chest',
    Chest: 'Neck',
    Neck: 'Head',
  };
  for (const side of ['Left', 'Right']) {
    m[`${side}Shoulder`] = `${side}UpperArm`;
    m[`${side}UpperArm`] = `${side}Forearm`;
    m[`${side}Forearm`] = `${side}Hand`;
    m[`${side}Hand`] = `${side}Middle1`; // palm points toward the middle finger
    m[`${side}UpLeg`] = `${side}Leg`;
    m[`${side}Leg`] = `${side}Foot`;
    m[`${side}Foot`] = `${side}Toe`;
    for (const key of ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']) {
      m[`${side}${key}1`] = `${side}${key}2`;
      m[`${side}${key}2`] = `${side}${key}3`;
    }
  }
  return m;
}

export const CANON_PRIMARY_CHILD = buildCanonPrimaryChild();

// ---- canonical -> ACCEPTABLE GLB bone-name candidates (auto-detection) -----
// Each canonical joint lists the bone-name suffixes we'll accept, most-specific
// first. This makes dropping in an arbitrary humanoid GLB trivial: Mixamo
// ("mixamorigLeftArm"), Ready Player Me (bare "LeftArm"), and many Blender/UE
// exports ("LeftUpperArm", "LeftUpLeg"/"LeftUpperLeg", finger bones with or
// without a "Hand" infix) all resolve. Matching is prefix-agnostic and
// punctuation/case-insensitive (see buildBoneMap), so "mixamorig:" / "mixamorig"
// / no-prefix all work. The default RPM/Mixamo names are first, so the proven
// mapping for the bundled avatar is unchanged.
function buildCanonCandidates() {
  const c = {
    Hips: ['Hips', 'Pelvis'],
    Spine: ['Spine'],
    Chest: ['Spine2', 'Chest', 'UpperChest', 'Spine1'], // Spine1 = last resort
    Neck: ['Neck'],
    Head: ['Head'],
  };
  for (const side of ['Left', 'Right']) {
    c[`${side}Shoulder`] = [`${side}Shoulder`, `${side}Clavicle`];
    c[`${side}UpperArm`] = [`${side}Arm`, `${side}UpperArm`, `${side}UpArm`];
    c[`${side}Forearm`] = [`${side}ForeArm`, `${side}Forearm`, `${side}LowerArm`];
    c[`${side}Hand`] = [`${side}Hand`, `${side}Wrist`];
    c[`${side}UpLeg`] = [`${side}UpLeg`, `${side}UpperLeg`, `${side}Thigh`];
    c[`${side}Leg`] = [`${side}Leg`, `${side}LowerLeg`, `${side}Calf`, `${side}Shin`];
    c[`${side}Foot`] = [`${side}Foot`, `${side}Ankle`];
    c[`${side}Toe`] = [`${side}ToeBase`, `${side}Toe`];
    for (const key of ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']) {
      for (let s = 1; s <= 3; s++) {
        c[`${side}${key}${s}`] = [`${side}Hand${key}${s}`, `${side}${key}${s}`];
      }
    }
  }
  return c;
}

export const CANON_CANDIDATES = buildCanonCandidates();

/** Strip a rig prefix like "mixamorig:" / "mixamorig9:" -> bare bone name. */
const strip = (name) => (name && name.includes(':') ? name.split(':').pop() : name);

/** Normalize a bone name for matching: drop prefix, lowercase, strip non-alnum. */
const norm = (name) => strip(name).toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * Resolve canonical joint names to the actual GLB bones under `root`.
 * @param {THREE.Object3D} root
 * @returns {{boneMap:Object, report:Object, bones:THREE.Bone[]}}
 */
export function buildBoneMap(root) {
  const bones = [];
  root.traverse((o) => { if (o.isBone) bones.push(o); });
  if (bones.length === 0) root.traverse((o) => { if (o.isObject3D && o !== root) bones.push(o); });

  // Normalized lookup (prefix/punctuation/case-insensitive); first bone wins.
  const byNorm = new Map();
  for (const b of bones) {
    const k = norm(b.name);
    if (k && !byNorm.has(k)) byNorm.set(k, b);
  }

  const sampleName = bones[0]?.name || '';
  const prefix = sampleName.includes(':')
    ? `${sampleName.split(':')[0]}:`
    : (/^mixamorig/i.test(sampleName) ? 'mixamorig' : '');

  const boneMap = {};
  const used = new Set();
  const candidates = Object.entries(CANON_CANDIDATES);

  // Pass 1: EXACT normalized match (most reliable; avoids Leg/UpLeg collisions).
  for (const [canon, names] of candidates) {
    for (const n of names) {
      const b = byNorm.get(norm(n));
      if (b && !used.has(b.uuid)) { boneMap[canon] = b; used.add(b.uuid); break; }
    }
  }
  // Pass 2: suffix match for anything still unresolved (side-prefixed, so safe).
  const missing = [];
  for (const [canon, names] of candidates) {
    if (boneMap[canon]) continue;
    let found = null;
    for (const n of names) {
      const want = norm(n);
      found = bones.find((b) => !used.has(b.uuid) && norm(b.name).endsWith(want));
      if (found) break;
    }
    if (found) { boneMap[canon] = found; used.add(found.uuid); } else missing.push(canon);
  }

  const has = (n) => !!boneMap[n];
  const fingerCount = Object.keys(boneMap).filter((n) => /(Thumb|Index|Middle|Ring|Pinky)\d$/.test(n)).length;
  const report = {
    prefix,
    totalBones: bones.length,
    mapped: Object.keys(boneMap).length,
    missing,
    fingerCount,
    hasFingers: has('LeftIndex1') && has('RightIndex1') && fingerCount >= 20,
    hasLegs: has('LeftUpLeg') && has('LeftFoot') && has('RightUpLeg') && has('RightFoot'),
  };
  return { boneMap, report, bones };
}

// ---- upright / facing alignment -------------------------------------------
/**
 * Compute the quaternion that rotates the GLB (as currently oriented in the
 * target space) so the character stands upright facing world +Z, with +X to its
 * anatomical right — matching the canonical convention. Inputs are positions in
 * the SAME space (e.g. the human root's local space).
 *
 * @param {THREE.Vector3} hipsP    pelvis position
 * @param {THREE.Vector3} upRefP   a higher torso position (neck/spine/head)
 * @param {THREE.Vector3} leftP    left-side reference (left hip or shoulder)
 * @param {THREE.Vector3} rightP   right-side reference (right hip or shoulder)
 * @returns {THREE.Quaternion}
 */
export function measureUprightAlign(hipsP, upRefP, leftP, rightP) {
  const up = new THREE.Vector3().subVectors(upRefP, hipsP);
  if (up.lengthSq() < 1e-9) up.set(0, 1, 0);
  up.normalize();

  const right = new THREE.Vector3().subVectors(rightP, leftP);
  if (right.lengthSq() < 1e-9) right.set(1, 0, 0);
  right.normalize();

  // forward = right x up  (right-handed: X x Y = Z = +Z forward)
  const forward = new THREE.Vector3().crossVectors(right, up).normalize();
  // re-orthonormalize right & up against forward
  right.crossVectors(up, forward).normalize();
  up.crossVectors(forward, right).normalize();

  // The humanoid GLBs we target (Mixamo / RPM) are authored so the leg-span x up
  // cross-product points to the character's BACK, which leaves the body facing
  // canonical -Z (away from camera) — the exact opposite of the mannequin. Flip
  // 180° about up (negating right & forward keeps the basis a proper rotation,
  // NOT a mirror) so the human faces canonical +Z, matching the mannequin for an
  // identical pose. The per-bone retargeter recomputes its corrected rest after
  // this alignment, so pose accuracy is unaffected.
  right.negate();
  forward.negate();

  // basis maps canonical(+X,+Y,+Z) -> glb(right,up,forward); invert => glb->canonical
  const m = new THREE.Matrix4().makeBasis(right, up, forward);
  const q = new THREE.Quaternion().setFromRotationMatrix(m);
  return q.invert();
}

// ---- forward kinematics over the canonical rig -----------------------------
const PARENT_NAME = new Map(JOINTS.map((j) => [j.name, j.parent]));

// ===========================================================================
export class HumanRetargeter {
  /**
   * @param {{root:THREE.Object3D, boneMap:Object, object3D:THREE.Object3D}} cfg
   *   root     : the loaded GLB scene subtree containing the bones
   *   boneMap  : { canonicalName: THREE.Bone }
   *   object3D : the human root whose LOCAL space is "canonical space"
   */
  constructor({ root, boneMap, object3D }) {
    this.boneMap = boneMap;
    this.object3D = object3D;

    this._canonOf = new Map();
    for (const [n, b] of Object.entries(boneMap)) this._canonOf.set(b.uuid, n);

    // bones in parent-before-child order (whole skeleton subtree)
    this._order = [];
    this._collect(root);
    this._inOrder = new Set(this._order.map((b) => b.uuid));

    // scratch
    this._e = new THREE.Euler();
    this._qScratch = new THREE.Quaternion();

    // bind locals + per-bone child axis (mapped bones only). World matrices must
    // be current (bind pose) so _boneAxisLocal can read child world positions
    // across unmapped intermediate bones.
    this.object3D.updateWorldMatrix(true, true);
    this._bindLocal = new Map();
    this._axisLocal = new Map();
    for (const b of this._order) this._bindLocal.set(b.uuid, b.quaternion.clone());
    for (const b of this._order) {
      const canon = this._canonOf.get(b.uuid);
      if (canon) this._axisLocal.set(b.uuid, this._boneAxisLocal(b, canon));
    }

    // canonical REST world quats (+ inverses), REST positions, and posed scratch.
    this._restCanonW = new Map();
    this._restCanonInv = new Map();
    this._restCanonPos = new Map();
    this._posedW = new Map();
    this._fkInto(REST_POSE, this._restCanonW);
    for (const [n, q] of this._restCanonW) this._restCanonInv.set(n, q.clone().invert());
    this._computeRestCanonPositions();

    // external (non-bone) parent world quats, in object3D-local space
    this._externParentW = new Map();
    this._computeExternParents();

    // corrected rest world for every GLB bone (object3D-local space)
    this._restGlbW = new Map();
    this._computeCorrectedRest();

    // per-frame target world cache
    this._targetW = new Map();
    for (const b of this._order) this._targetW.set(b.uuid, new THREE.Quaternion());
  }

  // -- setup helpers ---------------------------------------------------------
  _collect(node) {
    if (node.isBone) this._order.push(node);
    for (const c of node.children) this._collect(c);
  }

  /**
   * The bone-LOCAL direction this bone "points" (toward its anatomical primary
   * child). Uses the explicit CANON_PRIMARY_CHILD map so multi-child joints
   * (Hips, Chest, Hand) are unambiguous, and reads the child's world position so
   * it works even when the mapped child is a GRANDCHILD across unmapped bones
   * (e.g. Spine -> Spine2 over a Spine1). Falls back to the longest direct child
   * for leaves (Head / finger-tips / toes) or unmapped bones.
   */
  _boneAxisLocal(bone, canonName) {
    const childCanon = CANON_PRIMARY_CHILD[canonName];
    const childBone = childCanon ? this.boneMap[childCanon] : null;
    if (childBone && childBone !== bone) {
      const boneInv = new THREE.Matrix4().copy(bone.matrixWorld).invert();
      const childLocal = childBone.getWorldPosition(new THREE.Vector3()).applyMatrix4(boneInv);
      if (childLocal.lengthSq() > 1e-12) return childLocal.normalize();
    }
    let best = null;
    let bestLen = -1;
    for (const c of bone.children) {
      const l = c.position.lengthSq();
      if (l > bestLen) { bestLen = l; best = c; }
    }
    if (best && best.position.lengthSq() > 1e-12) return best.position.clone().normalize();
    return new THREE.Vector3(0, 1, 0);
  }

  /** World positions (canonical space) of every canonical joint at REST. */
  _computeRestCanonPositions() {
    for (const j of JOINTS) {
      const off = new THREE.Vector3().fromArray(j.offset);
      const pn = PARENT_NAME.get(j.name);
      if (pn) {
        const pPos = this._restCanonPos.get(pn);
        const pQ = this._restCanonW.get(pn);
        this._restCanonPos.set(j.name, off.applyQuaternion(pQ).add(pPos));
      } else {
        this._restCanonPos.set(j.name, off);
      }
    }
  }

  /** Canonical REST world direction a bone points (toward its primary child). */
  _canonRestDir(canon) {
    const childCanon = CANON_PRIMARY_CHILD[canon];
    if (childCanon && this._restCanonPos.has(childCanon) && this._restCanonPos.has(canon)) {
      const d = this._restCanonPos.get(childCanon).clone().sub(this._restCanonPos.get(canon));
      if (d.lengthSq() > 1e-12) return d.normalize();
    }
    return Y_AXIS.clone().applyQuaternion(this._restCanonW.get(canon)).normalize();
  }

  /** Forward kinematics: fill `out` (name->Quaternion world) for the given pose. */
  _fkInto(pose, out) {
    for (const j of JOINTS) {
      let q = out.get(j.name);
      if (!q) { q = new THREE.Quaternion(); out.set(j.name, q); }
      const p = pose[j.name] || REST_POSE[j.name];
      this._e.set(p[0] * D2R, p[1] * D2R, p[2] * D2R, 'XYZ');
      q.setFromEuler(this._e);
      const pn = PARENT_NAME.get(j.name);
      if (pn) q.premultiply(out.get(pn)); // world = parentWorld * local
    }
  }

  /** World quaternions (object3D-local space) of each root bone's non-bone parent. */
  _computeExternParents() {
    this.object3D.updateWorldMatrix(true, false);
    const objInv = this.object3D.getWorldQuaternion(new THREE.Quaternion()).invert();
    for (const b of this._order) {
      const parent = b.parent;
      const parentIsBone = parent && this._inOrder.has(parent.uuid);
      if (parentIsBone) continue;
      const pw = parent
        ? objInv.clone().multiply(parent.getWorldQuaternion(new THREE.Quaternion()))
        : new THREE.Quaternion();
      this._externParentW.set(b.uuid, pw);
    }
  }

  _parentRestW(bone) {
    const parent = bone.parent;
    if (parent && this._inOrder.has(parent.uuid)) return this._restGlbW.get(parent.uuid);
    return this._externParentW.get(bone.uuid) || new THREE.Quaternion();
  }

  /** One-time: swing each mapped bone so canonical REST directions are matched. */
  _computeCorrectedRest() {
    for (const b of this._order) {
      const parentRW = this._parentRestW(b);
      const bind = this._bindLocal.get(b.uuid);
      const w0 = parentRW.clone().multiply(bind); // bind world under corrected parent
      const canon = this._canonOf.get(b.uuid);
      if (canon && this._restCanonW.has(canon)) {
        const dirNow = this._axisLocal.get(b.uuid).clone().applyQuaternion(w0).normalize();
        const dirWant = this._canonRestDir(canon);
        const swing = new THREE.Quaternion().setFromUnitVectors(dirNow, dirWant);
        this._restGlbW.set(b.uuid, swing.multiply(w0));
      } else {
        this._restGlbW.set(b.uuid, w0);
      }
    }
  }

  // -- per frame -------------------------------------------------------------
  /** Apply a canonical pose (name->[x,y,z] deg) to the GLB skeleton. */
  apply(canonPose) {
    this._fkInto(canonPose || REST_POSE, this._posedW);

    for (const b of this._order) {
      const parent = b.parent;
      const parentW = (parent && this._inOrder.has(parent.uuid))
        ? this._targetW.get(parent.uuid)
        : (this._externParentW.get(b.uuid) || this._qScratch.identity());

      const tw = this._targetW.get(b.uuid);
      const canon = this._canonOf.get(b.uuid);
      if (canon && this._posedW.has(canon)) {
        // deformation = posed * rest^-1 ; target = deformation * restGlbW
        tw.copy(this._posedW.get(canon)).multiply(this._restCanonInv.get(canon)).multiply(this._restGlbW.get(b.uuid));
      } else {
        tw.copy(parentW).multiply(this._bindLocal.get(b.uuid));
      }

      // local = parentW^-1 * tw
      b.quaternion.copy(parentW).invert().multiply(tw);
    }
  }
}
