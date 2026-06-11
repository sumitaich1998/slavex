// @vitest-environment node
// =============================================================================
// CharacterHuman — GLB loading (mocked GLTFLoader), bone-map gating, material
// pass, align/fit, and the canonical interface. Scenes are REAL three.js
// skeletons from _charbodyHelpers; only the network/loader boundary is faked.
// =============================================================================
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as THREE from 'three';
import { buildGltfScene, buildHumanSkeleton } from './_charbodyHelpers.js';

const loaderState = vi.hoisted(() => ({ impl: null, urls: [] }));
vi.mock('three/addons/loaders/GLTFLoader.js', () => ({
  GLTFLoader: class {
    loadAsync(url) {
      loaderState.urls.push(url);
      if (!loaderState.impl) return Promise.reject(new Error('download failed'));
      return loaderState.impl(url);
    }
  },
}));

import { CharacterHuman } from '../../src/character/CharacterHuman.js';

let logSpy;
let warnSpy;
beforeEach(() => {
  loaderState.impl = null;
  loaderState.urls = [];
  delete globalThis.CHARACTER_GLB;
  delete process.env.CHARACTER_GLB;
  logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
  warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  delete globalThis.CHARACTER_GLB;
  delete process.env.CHARACTER_GLB;
  logSpy.mockRestore();
  warnSpy.mockRestore();
});

/** Construct a CharacterHuman against a scene factory and await the attempt. */
async function load(sceneFactory, opts = {}) {
  loaderState.impl = async () => sceneFactory();
  const human = new CharacterHuman(opts);
  await human.ready;
  return human;
}

describe('URL resolution', () => {
  it('defaults to /models/human.glb', async () => {
    const h = new CharacterHuman();
    await h.ready;
    expect(loaderState.urls).toEqual(['/models/human.glb']);
  });

  it('opts.url wins over everything', async () => {
    globalThis.CHARACTER_GLB = '/global.glb';
    process.env.CHARACTER_GLB = '/env.glb';
    const h = new CharacterHuman({ url: '/opts.glb' });
    await h.ready;
    expect(loaderState.urls).toEqual(['/opts.glb']);
  });

  it('globalThis.CHARACTER_GLB wins over the env variable', async () => {
    globalThis.CHARACTER_GLB = '/global.glb';
    process.env.CHARACTER_GLB = '/env.glb';
    const h = new CharacterHuman();
    await h.ready;
    expect(loaderState.urls).toEqual(['/global.glb']);
  });

  it('falls back to process.env.CHARACTER_GLB', async () => {
    process.env.CHARACTER_GLB = '/env.glb';
    const h = new CharacterHuman();
    await h.ready;
    expect(loaderState.urls).toEqual(['/env.glb']);
  });
});

describe('graceful failure paths', () => {
  it('download failure -> unusable, emptied group, resolves to itself', async () => {
    const h = new CharacterHuman();
    const resolved = await h.ready;
    expect(resolved).toBe(h);
    expect(h.isUsable()).toBe(false);
    expect(h.object3D.children).toHaveLength(0);
    expect(warnSpy).toHaveBeenCalledWith(
      '[CharacterHuman] load failed; mannequin-only fallback:',
      'download failed'
    );
  });

  it('a GLB with no scene at all fails gracefully', async () => {
    const h = await load(() => ({}));
    expect(h.isUsable()).toBe(false);
    expect(warnSpy.mock.calls[0][1]).toBe('GLB has no scene');
  });

  it('falls back to gltf.scenes[0] when gltf.scene is missing', async () => {
    loaderState.impl = async () => ({ scenes: [buildGltfScene().scene] });
    const h = new CharacterHuman();
    await h.ready;
    expect(h.isUsable()).toBe(true);
  });

  it('a rig without fingers is rejected as unusable', async () => {
    const h = await load(() => ({ scene: buildGltfScene({ includeFingers: false }).scene }));
    expect(h.isUsable()).toBe(false);
    expect(String(warnSpy.mock.calls[0][1])).toContain('unusable rig (fingers=false, legs=true)');
  });

  it('a rig without legs is rejected as unusable', async () => {
    const h = await load(() => ({ scene: buildGltfScene({ includeLegs: false }).scene }));
    expect(h.isUsable()).toBe(false);
    expect(String(warnSpy.mock.calls[0][1])).toContain('legs=false');
  });

  it('non-Error rejections are stringified in the warn line', async () => {
    loaderState.impl = () => Promise.reject('plain string failure');
    const h = new CharacterHuman();
    await h.ready;
    expect(warnSpy).toHaveBeenCalledWith(
      '[CharacterHuman] load failed; mannequin-only fallback:',
      'plain string failure'
    );
  });
});

describe('successful load', () => {
  it('builds the fit/align hierarchy and becomes usable', async () => {
    const built = buildGltfScene();
    const h = await load(() => ({ scene: built.scene }));
    expect(h.isUsable()).toBe(true);
    expect(h.object3D.children).toHaveLength(1);
    const fit = h.object3D.children[0];
    expect(fit.name).toBe('humanFit');
    expect(fit.children[0].name).toBe('humanAlign');
    expect(fit.children[0].children[0]).toBe(built.scene);
    expect(h.getReport().mapped).toBeGreaterThanOrEqual(51);
    expect(h.getReport().missing).toEqual([]);
  });

  it('marks skinned meshes unculled and all meshes shadow-enabled', async () => {
    const built = buildGltfScene();
    const h = await load(() => ({ scene: built.scene }));
    expect(h.isUsable()).toBe(true);
    expect(built.skinned.frustumCulled).toBe(false);
    expect(built.skinned.castShadow).toBe(true);
    expect(built.skinned.receiveShadow).toBe(true);
  });

  it('logs the skeleton inventory and the unmapped-joints line when toes are missing', async () => {
    const h = await load(() => ({ scene: buildGltfScene({ includeToes: false }).scene }));
    expect(h.isUsable()).toBe(true); // toes are not required
    expect(h.getReport().missing).toEqual(expect.arrayContaining(['LeftToe', 'RightToe']));
    const logged = logSpy.mock.calls.map((c) => c[0]);
    expect(logged.some((l) => String(l).includes('unmapped canonical joints:'))).toBe(true);
    expect(logged.some((l) => String(l).includes('skeleton ('))).toBe(true);
  });

  it('scales to the target height with feet on the floor, centered', async () => {
    const h = await load(() => ({ scene: buildGltfScene().scene }));
    h.object3D.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(h._fitGroup);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    expect(size.y).toBeCloseTo(1.8, 3);
    expect(box.min.y).toBeCloseTo(0, 3);
    expect(center.x).toBeCloseTo(0, 6);
    expect(center.z).toBeCloseTo(0, 6);
  });

  it('honours a custom targetHeight', async () => {
    const h = await load(() => ({ scene: buildGltfScene().scene }), { targetHeight: 2.2 });
    h.object3D.updateWorldMatrix(true, true);
    const size = new THREE.Box3().setFromObject(h._fitGroup).getSize(new THREE.Vector3());
    expect(size.y).toBeCloseTo(2.2, 3);
  });

  it('guards the height fallback when the visual bound is degenerate (flat mesh)', async () => {
    const h = await load(() => {
      const { scene } = buildHumanSkeleton();
      const flat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0, 0.5), new THREE.MeshStandardMaterial());
      scene.add(flat);
      return { scene };
    });
    expect(h.isUsable()).toBe(true);
    // size.y === 0 -> h falls back to 1 -> scale becomes exactly targetHeight/1.
    expect(h._fitGroup.scale.x).toBeCloseTo(1.8, 10);
  });
});

describe('upright-alignment up-reference fallbacks', () => {
  it.each([
    ['Chest when Neck is unmapped', ['Neck']],
    ['Head when Neck+Chest are unmapped', ['Neck', 'Spine1', 'Spine2']],
    ['Spine when Neck+Chest+Head are unmapped', ['Neck', 'Spine1', 'Spine2', 'Head']],
  ])('falls back to %s', async (_label, renames) => {
    const h = await load(() => {
      const built = buildGltfScene();
      renames.forEach((name, i) => {
        built.bones[name].name = `Junk${i}Q`;
      });
      return { scene: built.scene };
    });
    expect(h.isUsable()).toBe(true);
    const q = h._alignGroup.quaternion;
    expect(Number.isFinite(q.x + q.y + q.z + q.w)).toBe(true);
    expect(Math.abs(q.length() - 1)).toBeLessThan(1e-6);
  });
});

describe('material improvement pass', () => {
  let mats;
  beforeEach(async () => {
    const built = buildGltfScene();
    mats = built.materials;
    await load(() => ({ scene: built.scene }));
  });

  it('clamps shiny untextured standard materials to matte', () => {
    expect(mats.mShinyRough.metalness).toBeCloseTo(0.05, 10);
    expect(mats.mShinyRough.flatShading).toBe(false);
    expect(mats.mShinyRough.roughness).toBeCloseTo(0.72, 10);
  });

  it('pulls an out-of-range high roughness back to 0.72', () => {
    expect(mats.mHighRough.roughness).toBeCloseTo(0.72, 10);
    expect(mats.mHighRough.metalness).toBeCloseTo(0.05, 10);
  });

  it('keeps an in-range roughness untouched', () => {
    expect(mats.mInRange.roughness).toBeCloseTo(0.5, 10);
  });

  it('treats a nullish metalness as 0', () => {
    expect(mats.mNullMetal.metalness).toBe(0);
    expect(mats.mNullMetal.roughness).toBeCloseTo(0.6, 10);
  });

  it('leaves textured materials essentially as-is (roughness kept)', () => {
    expect(mats.texturedMat.roughness).toBe(1); // three's default, untouched
    expect(mats.texturedMat.envMapIntensity).toBe(1.0);
  });

  it('skips non-standard materials safely (no envMapIntensity invented)', () => {
    expect(mats.mBasic.envMapIntensity).toBeUndefined();
    expect(mats.mBasic.metalness).toBeUndefined();
  });
});

describe('canonical interface', () => {
  it('hasJoint reflects the bone map (false before/after failed load)', async () => {
    const failed = new CharacterHuman();
    expect(failed.hasJoint('Head')).toBe(false); // pre-resolution: no bone map yet
    await failed.ready;
    expect(failed.hasJoint('Head')).toBe(false);

    const h = await load(() => ({ scene: buildGltfScene().scene }));
    expect(h.hasJoint('Head')).toBe(true);
    expect(h.hasJoint('LeftIndex1')).toBe(true);
    expect(h.hasJoint('Bogus')).toBe(false);
  });

  it('setCanonicalRotation stores new entries and mutates existing ones in place', async () => {
    const h = await load(() => ({ scene: buildGltfScene().scene }));
    h.setCanonicalRotation('Head', [1, 2, 3]);
    const ref = h._canonPose.Head;
    expect(ref).toEqual([1, 2, 3]);
    h.setCanonicalRotation('Head', [4, 5, 6]);
    expect(h._canonPose.Head).toBe(ref); // same array, mutated
    expect(ref).toEqual([4, 5, 6]);
    h.setCanonicalRotation('Head', null); // ignored
    expect(ref).toEqual([4, 5, 6]);
  });

  it('update retargets the stored pose and refreshes skinned skeletons', async () => {
    const built = buildGltfScene();
    const h = await load(() => ({ scene: built.scene }));
    const applySpy = vi.spyOn(h._retargeter, 'apply');
    const skelSpy = vi.spyOn(built.skinned.skeleton, 'update');
    h.setCanonicalRotation('RightUpperArm', [0, 0, -90]);
    h.update(0.016);
    expect(applySpy).toHaveBeenCalledWith(h._canonPose);
    expect(skelSpy).toHaveBeenCalledTimes(1);
  });

  it('update is a no-op while unusable', async () => {
    const h = new CharacterHuman();
    expect(() => h.update(0.016)).not.toThrow(); // before ready
    await h.ready;
    expect(() => h.update(0.016)).not.toThrow(); // after failed load
  });

  it('getReport is null before any load completes', () => {
    const h = new CharacterHuman();
    expect(h.getReport()).toBeNull();
  });
});
