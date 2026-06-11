// @vitest-environment node
// =============================================================================
// retarget.js — bone-name maps, GLB bone-map resolution, upright alignment, and
// the HumanRetargeter math (verified against an INDEPENDENT canonical FK).
// =============================================================================
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import {
  CANON_TO_GLB,
  CANON_PRIMARY_CHILD,
  CANON_CANDIDATES,
  buildBoneMap,
  measureUprightAlign,
  HumanRetargeter,
} from '../../src/character/retarget.js';
import { JOINTS, JOINT_NAMES, REST_POSE } from '../../src/character/rig.js';
import { buildHumanSkeleton, mountSkeleton, makeBone } from './_charbodyHelpers.js';

const D2R = Math.PI / 180;

// --- independent canonical FK (small re-derivation used as the test oracle) ---
const PARENT = new Map(JOINTS.map((j) => [j.name, j.parent]));
const OFFSET = new Map(JOINTS.map((j) => [j.name, j.offset]));

/** World quats + positions for a canonical pose, derived independently. */
function fk(pose = {}) {
  const quat = new Map();
  const pos = new Map();
  for (const j of JOINTS) {
    const p = pose[j.name] || REST_POSE[j.name];
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(p[0] * D2R, p[1] * D2R, p[2] * D2R, 'XYZ'));
    const off = new THREE.Vector3().fromArray(OFFSET.get(j.name));
    const pn = PARENT.get(j.name);
    if (pn) {
      q.premultiply(quat.get(pn));
      pos.set(j.name, off.applyQuaternion(quat.get(pn)).add(pos.get(pn)));
    } else {
      pos.set(j.name, off);
    }
    quat.set(j.name, q);
  }
  return { quat, pos };
}

/** Direction joint -> primary child for a given FK solution (or null). */
function canonDir(fkOut, name) {
  const child = CANON_PRIMARY_CHILD[name];
  if (!child) return null;
  const d = fkOut.pos.get(child).clone().sub(fkOut.pos.get(name));
  return d.lengthSq() > 1e-12 ? d.normalize() : null;
}

describe('static name maps', () => {
  it('CANON_TO_GLB covers all 51 canonical joints', () => {
    expect(Object.keys(CANON_TO_GLB).sort()).toEqual([...JOINT_NAMES].sort());
  });

  it.each([
    ['Hips', 'Hips'],
    ['Chest', 'Spine2'],
    ['LeftUpperArm', 'LeftArm'],
    ['RightForearm', 'RightForeArm'],
    ['LeftToe', 'LeftToeBase'],
    ['RightThumb1', 'RightHandThumb1'],
    ['LeftPinky3', 'LeftHandPinky3'],
  ])('CANON_TO_GLB maps %s -> %s', (canon, glb) => {
    expect(CANON_TO_GLB[canon]).toBe(glb);
  });

  it.each([
    ['Hips', 'Spine'],
    ['Chest', 'Neck'],
    ['LeftHand', 'LeftMiddle1'],
    ['RightFoot', 'RightToe'],
    ['LeftThumb1', 'LeftThumb2'],
    ['RightPinky2', 'RightPinky3'],
  ])('CANON_PRIMARY_CHILD maps %s -> %s', (canon, child) => {
    expect(CANON_PRIMARY_CHILD[canon]).toBe(child);
  });

  it('leaves (Head, finger tips, toes) have no primary child', () => {
    expect(CANON_PRIMARY_CHILD.Head).toBeUndefined();
    expect(CANON_PRIMARY_CHILD.LeftIndex3).toBeUndefined();
    expect(CANON_PRIMARY_CHILD.RightToe).toBeUndefined();
  });

  it('CANON_CANDIDATES lists alternatives, most specific first', () => {
    expect(CANON_CANDIDATES.Chest).toEqual(['Spine2', 'Chest', 'UpperChest', 'Spine1']);
    expect(CANON_CANDIDATES.LeftUpperArm).toEqual(['LeftArm', 'LeftUpperArm', 'LeftUpArm']);
    expect(CANON_CANDIDATES.RightLeg).toEqual(['RightLeg', 'RightLowerLeg', 'RightCalf', 'RightShin']);
    expect(CANON_CANDIDATES.LeftIndex2).toEqual(['LeftHandIndex2', 'LeftIndex2']);
    expect(Object.keys(CANON_CANDIDATES).sort()).toEqual([...JOINT_NAMES].sort());
  });
});

describe('buildBoneMap', () => {
  it('maps a bare-named (Ready Player Me style) skeleton completely', () => {
    const { scene } = buildHumanSkeleton();
    const { boneMap, report } = buildBoneMap(scene);
    expect(report.mapped).toBe(51);
    expect(report.missing).toEqual([]);
    expect(report.hasFingers).toBe(true);
    expect(report.hasLegs).toBe(true);
    expect(report.fingerCount).toBe(30);
    expect(report.prefix).toBe('');
    expect(boneMap.Chest.name).toBe('Spine2');
    expect(boneMap.LeftUpperArm.name).toBe('LeftArm');
  });

  it.each([
    ['mixamorig:', 'mixamorig:'],
    ['mixamorig', 'mixamorig'],
  ])('handles the "%s" rig prefix (reported as "%s")', (prefix, reported) => {
    const { scene } = buildHumanSkeleton({ prefix });
    const { boneMap, report } = buildBoneMap(scene);
    expect(report.prefix).toBe(reported);
    expect(report.mapped).toBe(51);
    expect(boneMap.Hips.name).toBe(`${prefix}Hips`);
    expect(boneMap.RightThumb2.name).toBe(`${prefix}RightHandThumb2`);
  });

  it('maps finger bones without the "Hand" infix via candidate alternatives', () => {
    const { scene } = buildHumanSkeleton({ fingerInfix: '' });
    const { boneMap, report } = buildBoneMap(scene);
    expect(report.hasFingers).toBe(true);
    expect(boneMap.LeftIndex1.name).toBe('LeftIndex1');
  });

  it('falls back to plain Object3D nodes when the scene has no THREE.Bone', () => {
    const { scene } = buildHumanSkeleton({ useBones: false });
    const { report, bones } = buildBoneMap(scene);
    expect(bones.length).toBeGreaterThan(0);
    expect(bones.every((b) => !b.isBone)).toBe(true);
    expect(report.mapped).toBe(51);
  });

  it('resolves decorated names through the suffix pass', () => {
    const { scene } = buildHumanSkeleton({ prefix: 'Char_' }); // "Char_LeftArm" etc.
    const { boneMap, report } = buildBoneMap(scene);
    expect(report.prefix).toBe(''); // not a mixamo prefix, no colon
    expect(report.mapped).toBe(51);
    expect(boneMap.LeftUpperArm.name).toBe('Char_LeftArm');
    expect(boneMap.LeftUpLeg.name).toBe('Char_LeftUpLeg'); // no UpLeg/Leg collision
    expect(boneMap.LeftLeg.name).toBe('Char_LeftLeg');
  });

  it('never assigns one bone to two canonical joints (first match wins)', () => {
    const { scene, bones } = buildHumanSkeleton();
    const mapped = buildBoneMap(scene).boneMap;
    const uuids = Object.values(mapped).map((b) => b.uuid);
    expect(new Set(uuids).size).toBe(uuids.length);
    expect(mapped.Spine.name).toBe('Spine');
    expect(bones.Spine1).toBeTruthy(); // the unmapped intermediate stayed unmapped
    expect(Object.values(mapped)).not.toContain(bones.Spine1);
  });

  it('first bone wins on duplicate names', () => {
    const { scene, bones } = buildHumanSkeleton();
    const dupe = makeBone('Head');
    scene.add(dupe);
    const { boneMap } = buildBoneMap(scene);
    expect(boneMap.Head).toBe(bones.Head); // traversal order: original first
  });

  it('reports an empty skeleton gracefully', () => {
    const { boneMap, report, bones } = buildBoneMap(new THREE.Group());
    expect(bones).toEqual([]);
    expect(boneMap).toEqual({});
    expect(report.mapped).toBe(0);
    expect(report.prefix).toBe('');
    expect(report.missing.length).toBe(51);
    expect(report.hasFingers).toBe(false);
    expect(report.hasLegs).toBe(false);
  });

  it('flags missing fingers/legs in the report', () => {
    const noFingers = buildBoneMap(buildHumanSkeleton({ includeFingers: false }).scene).report;
    expect(noFingers.hasFingers).toBe(false);
    expect(noFingers.fingerCount).toBe(0);
    expect(noFingers.hasLegs).toBe(true);
    expect(noFingers.missing).toEqual(expect.arrayContaining(['LeftThumb1', 'RightPinky3']));

    const noLegs = buildBoneMap(buildHumanSkeleton({ includeLegs: false }).scene).report;
    expect(noLegs.hasLegs).toBe(false);
    expect(noLegs.hasFingers).toBe(true);
  });
});

describe('measureUprightAlign', () => {
  const v = (x, y, z) => new THREE.Vector3(x, y, z);

  it('is identity for a rig already upright, facing +Z, left at +X', () => {
    const q = measureUprightAlign(v(0, 1, 0), v(0, 1.6, 0), v(0.1, 0.9, 0), v(-0.1, 0.9, 0));
    const fwd = v(0, 0, 1).applyQuaternion(q);
    const up = v(0, 1, 0).applyQuaternion(q);
    expect(fwd.distanceTo(v(0, 0, 1))).toBeLessThan(1e-6);
    expect(up.distanceTo(v(0, 1, 0))).toBeLessThan(1e-6);
  });

  it('turns a rig facing -Z by 180 degrees about up', () => {
    const q = measureUprightAlign(v(0, 1, 0), v(0, 1.6, 0), v(-0.1, 0.9, 0), v(0.1, 0.9, 0));
    const fwd = v(0, 0, -1).applyQuaternion(q); // the rig's own facing
    const up = v(0, 1, 0).applyQuaternion(q);
    expect(fwd.distanceTo(v(0, 0, 1))).toBeLessThan(1e-6);
    expect(up.distanceTo(v(0, 1, 0))).toBeLessThan(1e-6);
  });

  it('stands up a rig authored lying on its back (up along +Z)', () => {
    const q = measureUprightAlign(v(0, 0, 0), v(0, 0, 1), v(0.1, 0, 0), v(-0.1, 0, 0));
    const up = v(0, 0, 1).applyQuaternion(q); // the rig's own "up"
    expect(up.distanceTo(v(0, 1, 0))).toBeLessThan(1e-6);
  });

  it('defaults a degenerate up vector to +Y', () => {
    const q = measureUprightAlign(v(0, 1, 0), v(0, 1, 0), v(0.1, 1, 0), v(-0.1, 1, 0));
    const up = v(0, 1, 0).applyQuaternion(q);
    expect(up.distanceTo(v(0, 1, 0))).toBeLessThan(1e-6);
  });

  it('defaults a degenerate right vector to +X', () => {
    const q = measureUprightAlign(v(0, 1, 0), v(0, 1.6, 0), v(0.1, 0.9, 0), v(0.1, 0.9, 0));
    // up survives; the rig is treated as left-at-... right defaulted then flipped.
    const up = v(0, 1, 0).applyQuaternion(q);
    expect(up.distanceTo(v(0, 1, 0))).toBeLessThan(1e-6);
    expect(Math.abs(q.length() - 1)).toBeLessThan(1e-9);
  });

  it('always returns a proper rotation (det +1, unit length)', () => {
    const q = measureUprightAlign(v(0.3, 0.2, 0.1), v(0.35, 1.4, -0.2), v(0.5, 0.25, 0.05), v(0.1, 0.22, 0.12));
    expect(Math.abs(q.length() - 1)).toBeLessThan(1e-9);
    const m = new THREE.Matrix4().makeRotationFromQuaternion(q);
    expect(m.determinant()).toBeCloseTo(1, 9);
  });
});

describe('HumanRetargeter — rest-pose contract', () => {
  it('after apply(REST), every mapped bone POINTS exactly like the canonical bone', () => {
    const { scene, object3D } = mountSkeleton();
    const { boneMap } = buildBoneMap(scene);
    const rt = new HumanRetargeter({ root: scene, boneMap, object3D });

    rt.apply(REST_POSE);
    object3D.updateWorldMatrix(true, true);

    const rest = fk();
    for (const [canon, bone] of Object.entries(boneMap)) {
      const want = canonDir(rest, canon);
      if (!want) continue; // leaves have no defined direction
      const childBone = boneMap[CANON_PRIMARY_CHILD[canon]];
      const got = childBone
        .getWorldPosition(new THREE.Vector3())
        .sub(bone.getWorldPosition(new THREE.Vector3()))
        .normalize();
      expect(got.distanceTo(want), `${canon} direction`).toBeLessThan(1e-6);
    }
  });

  it('apply(null) and apply(undefined) settle into the rest pose', () => {
    const { scene, object3D } = mountSkeleton();
    const { boneMap } = buildBoneMap(scene);
    const rt = new HumanRetargeter({ root: scene, boneMap, object3D });

    rt.apply(REST_POSE);
    object3D.updateWorldMatrix(true, true);
    const want = boneMap.LeftHand.getWorldQuaternion(new THREE.Quaternion());

    rt.apply({ LeftUpperArm: [40, 10, -20] }); // disturb
    rt.apply(null); // back to rest
    object3D.updateWorldMatrix(true, true);
    const got = boneMap.LeftHand.getWorldQuaternion(new THREE.Quaternion());
    expect(Math.abs(got.dot(want))).toBeGreaterThan(1 - 1e-9);
  });
});

describe('HumanRetargeter — posed contract (independent FK oracle)', () => {
  it.each([
    ['raise right arm', { RightUpperArm: [0, 0, 60] }],
    ['bend forward', { Spine: [30, 0, 0], Chest: [20, 0, 0] }],
    ['twist + tilt head', { Neck: [10, 40, 5] }],
    ['squat-ish legs', { LeftUpLeg: [-60, 0, 0], LeftLeg: [70, 0, 0], RightUpLeg: [-60, 0, 0], RightLeg: [70, 0, 0] }],
    ['curl fingers', { LeftIndex1: [60, 0, 0], LeftIndex2: [75, 0, 0] }],
  ])('%s: GLB bone directions track the canonical deformation', (_label, pose) => {
    const { scene, object3D } = mountSkeleton();
    const { boneMap } = buildBoneMap(scene);
    const rt = new HumanRetargeter({ root: scene, boneMap, object3D });

    const full = { ...REST_POSE, ...pose };
    rt.apply(full);
    object3D.updateWorldMatrix(true, true);

    const rest = fk();
    const posed = fk(full);
    for (const canon of Object.keys(pose)) {
      const restDir = canonDir(rest, canon);
      if (!restDir) continue;
      // expected = deformation * restDir, deformation = posedW * restW^-1
      const deform = posed.quat.get(canon).clone().multiply(rest.quat.get(canon).clone().invert());
      const want = restDir.clone().applyQuaternion(deform);

      const bone = boneMap[canon];
      const childBone = boneMap[CANON_PRIMARY_CHILD[canon]];
      const got = childBone
        .getWorldPosition(new THREE.Vector3())
        .sub(bone.getWorldPosition(new THREE.Vector3()))
        .normalize();
      expect(got.distanceTo(want), `${canon} posed direction`).toBeLessThan(1e-6);
    }
  });

  it('partial poses fall back to REST for unspecified joints', () => {
    const { scene, object3D } = mountSkeleton();
    const { boneMap } = buildBoneMap(scene);
    const rt = new HumanRetargeter({ root: scene, boneMap, object3D });

    rt.apply(REST_POSE);
    object3D.updateWorldMatrix(true, true);
    const headRest = boneMap.Head.getWorldQuaternion(new THREE.Quaternion());

    rt.apply({ LeftIndex1: [50, 0, 0] }); // ONLY a finger; everything else -> rest
    object3D.updateWorldMatrix(true, true);
    const headNow = boneMap.Head.getWorldQuaternion(new THREE.Quaternion());
    expect(Math.abs(headNow.dot(headRest))).toBeGreaterThan(1 - 1e-9);
  });

  it('unmapped intermediate bones (Spine1) keep their bind-local rotation', () => {
    const { scene, object3D, bones } = mountSkeleton();
    const { boneMap } = buildBoneMap(scene);
    const bindLocal = bones.Spine1.quaternion.clone();
    const rt = new HumanRetargeter({ root: scene, boneMap, object3D });

    rt.apply({ ...REST_POSE, Spine: [25, 0, 0], Chest: [15, 5, 0] });
    expect(Math.abs(bones.Spine1.quaternion.dot(bindLocal))).toBeGreaterThan(1 - 1e-9);
  });
});

describe('HumanRetargeter — structural edge cases', () => {
  it('a mapped bone whose primary child is degenerate falls back to the longest direct child', () => {
    const { scene, object3D, bones } = mountSkeleton();
    // Make LeftHand -> LeftHandMiddle1 degenerate (zero offset).
    bones.LeftHandMiddle1.position.set(0, 0, 0);
    scene.updateMatrixWorld(true);
    const { boneMap } = buildBoneMap(scene);
    const rt = new HumanRetargeter({ root: scene, boneMap, object3D });
    expect(rt._axisLocal.get(boneMap.LeftHand.uuid).length()).toBeCloseTo(1, 9);
    rt.apply(REST_POSE); // still applies cleanly
  });

  it('a root-level bone with NO parent uses the identity extern parent', () => {
    const root = makeBone('Hips', [0, 1, 0]);
    const spine = makeBone('Spine', [0, 0.3, 0]);
    root.add(spine);
    root.updateMatrixWorld(true);
    const { boneMap } = buildBoneMap(root);
    expect(boneMap.Hips).toBe(root);
    const rt = new HumanRetargeter({ root, boneMap, object3D: new THREE.Group() });
    expect(() => rt.apply(REST_POSE)).not.toThrow();
    expect(Number.isFinite(root.quaternion.x)).toBe(true);
  });

  it('apply tolerates a bone missing from the extern-parent cache (identity fallback)', () => {
    const { scene, object3D } = mountSkeleton();
    const { boneMap } = buildBoneMap(scene);
    const rt = new HumanRetargeter({ root: scene, boneMap, object3D });
    // White-box: the cache is always populated in practice; clearing it exercises
    // the defensive identity fallback in apply().
    rt._externParentW.clear();
    expect(() => rt.apply(REST_POSE)).not.toThrow();
  });

  it('a leaf bone with children but no canonical child uses its longest child axis', () => {
    const { scene, object3D, bones } = mountSkeleton();
    // Give Head (leaf in CANON_PRIMARY_CHILD) two children of different lengths.
    const hat = makeBone('HatBone', [0, 0.05, 0]);
    const plume = makeBone('PlumeBone', [0, 0.3, 0.1]);
    bones.Head.add(hat);
    bones.Head.add(plume);
    scene.updateMatrixWorld(true);
    const { boneMap } = buildBoneMap(scene);
    const rt = new HumanRetargeter({ root: scene, boneMap, object3D });
    const axis = rt._axisLocal.get(boneMap.Head.uuid);
    const plumeDir = plume.position.clone().normalize();
    expect(axis.distanceTo(plumeDir)).toBeLessThan(1e-9);
  });
});

describe('HumanRetargeter — degenerate-geometry fallbacks', () => {
  it('_canonRestDir falls back to the bone +Y when child/parent rest positions coincide', () => {
    const { scene, object3D } = mountSkeleton();
    const { boneMap } = buildBoneMap(scene);
    const rt = new HumanRetargeter({ root: scene, boneMap, object3D });
    // Force the Neck and its primary child (Head) onto the same rest position so
    // the direction vector degenerates to ~zero length.
    rt._restCanonPos.set('Neck', rt._restCanonPos.get('Head').clone());
    const dir = rt._canonRestDir('Neck');
    expect(dir.length()).toBeCloseTo(1, 10);
    // The fallback is the joint's rest-world +Y (canonical torso = world up).
    expect(dir.y).toBeCloseTo(1, 6);
  });

  it('_parentRestW returns identity for an orphan bone with no extern entry', () => {
    const { scene, object3D } = mountSkeleton();
    const { boneMap } = buildBoneMap(scene);
    const rt = new HumanRetargeter({ root: scene, boneMap, object3D });
    const orphan = makeBone('Orphan', [0, 0, 0]); // parentless, never registered
    const q = rt._parentRestW(orphan);
    expect(q.equals(new THREE.Quaternion())).toBe(true);
  });
});
