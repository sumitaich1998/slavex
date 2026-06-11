// =============================================================================
// test/unit/_charbodyHelpers.js — shared (non-test) fixtures for the character
// body suites (retarget / CharacterHuman / CharacterManager).
// =============================================================================
// NOT a test file (no `.test.` in the name, so vitest never collects it, and the
// coverage config excludes test/**). These build REAL three.js bone skeletons +
// GLB-style scenes so the retargeter, buildBoneMap, and CharacterHuman run
// against genuine three objects (only the GLTFLoader boundary is mocked by the
// suites themselves).
// =============================================================================
import * as THREE from 'three';

/** A THREE.Bone with a name (Bone.isBone === true) and an optional position. */
export function makeBone(name, pos) {
  const b = new THREE.Bone();
  b.name = name;
  if (pos) b.position.set(pos[0], pos[1], pos[2]);
  return b;
}

/** A plain THREE.Object3D with a name + optional position (isBone === false). */
export function makeObj(name, pos) {
  const o = new THREE.Object3D();
  o.name = name;
  if (pos) o.position.set(pos[0], pos[1], pos[2]);
  return o;
}

const FINGER_KEYS = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'];

/**
 * Build a Mixamo/RPM-style humanoid skeleton (parent-before-child) with real
 * positions so every bone has a non-degenerate child direction.
 *
 * opts:
 *   prefix          ''(default) | 'mixamorig:' | 'mixamorig'  (applied to names)
 *   fingerInfix     'Hand'(default) | ''  -> finger names `${side}${infix}${k}${s}`
 *   useBones        true(default); false -> plain Object3D tree (no isBone)
 *   includeFingers  true(default)
 *   includeLegs     true(default)
 *   includeToes     true(default)
 *   spineChain      true(default) -> Spine->Spine1->Spine2 (Spine1 stays UNMAPPED,
 *                   an intermediate bone between mapped Spine and Chest=Spine2)
 *
 * @returns {{scene:THREE.Group, bones:Record<string,THREE.Object3D>, allBones:THREE.Object3D[]}}
 */
export function buildHumanSkeleton(opts = {}) {
  const {
    prefix = '',
    fingerInfix = 'Hand',
    useBones = true,
    includeFingers = true,
    includeLegs = true,
    includeToes = true,
    spineChain = true,
  } = opts;

  const make = useBones ? makeBone : makeObj;
  const N = (n) => `${prefix}${n}`;
  const scene = new THREE.Group();
  scene.name = `${prefix}Scene`;
  const bones = {};
  const allBones = [];

  const add = (name, parentKey, pos) => {
    const node = make(N(name), pos);
    (parentKey ? bones[parentKey] : scene).add(node);
    bones[name] = node;
    allBones.push(node);
    return node;
  };

  // --- torso / head ----------------------------------------------------------
  add('Hips', null, [0, 1.0, 0]);
  add('Spine', 'Hips', [0, 0.12, 0]);
  let chestParent = 'Spine';
  if (spineChain) {
    add('Spine1', 'Spine', [0, 0.12, 0]); // unmapped intermediate
    chestParent = 'Spine1';
  }
  add('Spine2', chestParent, [0, 0.12, 0]); // -> Chest
  add('Neck', 'Spine2', [0, 0.12, 0]);
  add('Head', 'Neck', [0, 0.16, 0]);

  // --- arms (from Spine2) ----------------------------------------------------
  for (const side of ['Left', 'Right']) {
    const sx = side === 'Left' ? 1 : -1;
    add(`${side}Shoulder`, 'Spine2', [sx * 0.05, 0.08, 0]);
    add(`${side}Arm`, `${side}Shoulder`, [sx * 0.12, 0, 0]); // -> UpperArm
    add(`${side}ForeArm`, `${side}Arm`, [sx * 0.25, 0, 0]); // -> Forearm
    add(`${side}Hand`, `${side}ForeArm`, [sx * 0.25, 0, 0]);

    if (includeFingers) {
      FINGER_KEYS.forEach((key, fi) => {
        let parentKey = `${side}Hand`;
        for (let s = 1; s <= 3; s++) {
          const name = `${side}${fingerInfix}${key}${s}`;
          const pos = s === 1
            ? [sx * (0.05 + 0.012 * fi), 0.02, 0]
            : [sx * 0.03, 0, 0];
          add(name, parentKey, pos);
          parentKey = name;
        }
      });
    }
  }

  // --- legs (from Hips) ------------------------------------------------------
  if (includeLegs) {
    for (const side of ['Left', 'Right']) {
      const sx = side === 'Left' ? 1 : -1;
      add(`${side}UpLeg`, 'Hips', [sx * 0.1, -0.06, 0]);
      add(`${side}Leg`, `${side}UpLeg`, [0, -0.42, 0]);
      add(`${side}Foot`, `${side}Leg`, [0, -0.42, 0]);
      if (includeToes) add(`${side}ToeBase`, `${side}Foot`, [0, -0.05, 0.12]);
    }
  }

  scene.updateMatrixWorld(true);
  return { scene, bones, allBones };
}

/**
 * Wrap a built skeleton in an object3D and return a ready-to-use retargeter
 * config (root + object3D with current world matrices).
 * @returns {{scene:THREE.Group, object3D:THREE.Group, bones:Record<string,THREE.Object3D>, allBones:THREE.Object3D[]}}
 */
export function mountSkeleton(skeletonOpts = {}) {
  const built = buildHumanSkeleton(skeletonOpts);
  const object3D = new THREE.Group();
  object3D.name = 'HumanRoot';
  object3D.add(built.scene);
  object3D.updateWorldMatrix(true, true);
  return { ...built, object3D };
}

/**
 * Build a GLB-style gltf.scene: the bone skeleton PLUS a SkinnedMesh and a few
 * extra meshes/materials exercising every branch of CharacterHuman._load and
 * _improveMaterials. Returns the scene plus references the suite asserts on.
 */
export function buildGltfScene(opts = {}) {
  const built = buildHumanSkeleton(opts);
  const { scene, allBones } = built;

  // A genuine SkinnedMesh bound to the real bones (skeleton.update() must work).
  const boxGeo = new THREE.BoxGeometry(0.4, 1.7, 0.25);
  boxGeo.translate(0, 0.85, 0); // feet near y=0 so _fit has a sane extent
  // Real skin attributes (everything weighted to bone 0): three's
  // Box3.setFromObject computes SKINNED bounds for SkinnedMesh and reads these.
  const vCount = boxGeo.attributes.position.count;
  boxGeo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(vCount * 4), 4));
  const weights = new Float32Array(vCount * 4);
  for (let i = 0; i < vCount; i++) weights[i * 4] = 1;
  boxGeo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
  const skinTex = new THREE.Texture();
  skinTex.needsUpdate = true;
  // Textured standard material: left essentially as-is by _improveMaterials.
  const texturedMat = new THREE.MeshStandardMaterial({ color: 0xcc9977 });
  texturedMat.map = skinTex;
  const skinned = new THREE.SkinnedMesh(boxGeo, texturedMat);
  skinned.name = 'Body';
  scene.add(skinned);
  scene.updateMatrixWorld(true);
  skinned.bind(new THREE.Skeleton(allBones.filter((b) => b.isBone)));

  // Untextured standard materials hitting each matte-fix branch:
  const mShinyRough = new THREE.MeshStandardMaterial({ color: 0x808080 });
  mShinyRough.metalness = 0.5; // -> clamped to 0.05
  mShinyRough.flatShading = true; // -> set false
  mShinyRough.roughness = 0.1; // below range -> 0.72
  const mHighRough = new THREE.MeshStandardMaterial({ color: 0x707070 });
  mHighRough.metalness = 0.3;
  mHighRough.roughness = 0.98; // above range -> 0.72
  const mInRange = new THREE.MeshStandardMaterial({ color: 0x606060 });
  mInRange.metalness = 0.2;
  mInRange.roughness = 0.5; // in range -> kept
  const mNullMetal = new THREE.MeshStandardMaterial({ color: 0x505050 });
  mNullMetal.metalness = undefined; // -> nullish branch (?? 0)
  mNullMetal.roughness = 0.6;
  // Non-standard, untextured material: no envMapIntensity, not MeshStandardMaterial.
  const mBasic = new THREE.MeshBasicMaterial({ color: 0x123456 });

  // Plain mesh with a material ARRAY incl. a null entry + a duplicate (texturedMat).
  const multiMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.2, 0.2),
    [null, mShinyRough, mHighRough, mInRange, mNullMetal, mBasic, texturedMat],
  );
  multiMesh.name = 'MultiMat';
  scene.add(multiMesh);

  // A mesh whose geometry has NO normals -> computeVertexNormals() runs.
  const noNormGeo = new THREE.BufferGeometry();
  noNormGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), 3),
  );
  const noNormMesh = new THREE.Mesh(noNormGeo, mInRange); // mInRange already seen -> dedup
  noNormMesh.name = 'NoNorm';
  scene.add(noNormMesh);

  // A fake "mesh" with isMesh but NO geometry -> the `g &&` guard's false side.
  const noGeoMesh = new THREE.Object3D();
  noGeoMesh.isMesh = true;
  noGeoMesh.name = 'NoGeo';
  noGeoMesh.material = new THREE.MeshStandardMaterial({ color: 0x111111 });
  noGeoMesh.material.roughness = 0.5;
  scene.add(noGeoMesh);

  // A non-mesh object -> _improveMaterials early-return + _load traverse skip.
  scene.add(makeObj('JustAGroup'));

  scene.updateMatrixWorld(true);
  return {
    ...built,
    skinned,
    materials: { texturedMat, mShinyRough, mHighRough, mInRange, mNullMetal, mBasic },
  };
}
