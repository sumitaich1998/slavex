// @vitest-environment node
// =============================================================================
// CharacterManager — dual-body broadcast, visibility, switching, fallbacks.
// The human's GLTFLoader is mocked; the mannequin is fully real.
// =============================================================================
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { buildGltfScene } from './_charbodyHelpers.js';

const loaderState = vi.hoisted(() => ({ impl: null }));
vi.mock('three/addons/loaders/GLTFLoader.js', () => ({
  GLTFLoader: class {
    loadAsync(url) {
      if (!loaderState.impl) return Promise.reject(new Error('download failed'));
      return loaderState.impl(url);
    }
  },
}));

import { CharacterManager } from '../../src/character/CharacterManager.js';

let logSpy;
let warnSpy;
beforeEach(() => {
  loaderState.impl = null;
  logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
  warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  logSpy.mockRestore();
  warnSpy.mockRestore();
});

const withHuman = () => {
  loaderState.impl = async () => ({ scene: buildGltfScene().scene });
};

describe('construction', () => {
  it('contains both bodies under one named group', async () => {
    const mgr = new CharacterManager();
    expect(mgr.object3D.name).toBe('CharacterManager');
    expect(mgr.object3D.children).toContain(mgr.mannequin.object3D);
    expect(mgr.object3D.children).toContain(mgr.human.object3D);
    await mgr.ready;
  });

  it('defaults to the mannequin and ready resolves to the manager', async () => {
    const mgr = new CharacterManager();
    expect(mgr.getActive()).toBe('mannequin');
    expect(await mgr.ready).toBe(mgr);
    expect(mgr.getActive()).toBe('mannequin');
  });

  it('opts.active="human" sticks once the human loads usable', async () => {
    withHuman();
    const mgr = new CharacterManager({ active: 'human' });
    expect(mgr.getActive()).toBe('human'); // optimistic until ready
    await mgr.ready;
    expect(mgr.getActive()).toBe('human');
    expect(mgr.human.object3D.visible).toBe(true);
    expect(mgr.mannequin.object3D.visible).toBe(false);
  });

  it('opts.active="human" falls back to mannequin when the human fails to load', async () => {
    const mgr = new CharacterManager({ active: 'human' });
    // While pending, the human is not yet usable -> the mannequin stays visible.
    expect(mgr.mannequin.object3D.visible).toBe(true);
    expect(mgr.human.object3D.visible).toBe(false);
    await mgr.ready;
    expect(mgr.getActive()).toBe('mannequin');
    expect(mgr.mannequin.object3D.visible).toBe(true);
  });

  it('any other opts.active value means mannequin', async () => {
    const mgr = new CharacterManager({ active: 'cyborg' });
    expect(mgr.getActive()).toBe('mannequin');
    await mgr.ready;
  });
});

describe('broadcast interface', () => {
  it('setCanonicalRotation reaches BOTH bodies', async () => {
    const mgr = new CharacterManager();
    const m = vi.spyOn(mgr.mannequin, 'setCanonicalRotation');
    const h = vi.spyOn(mgr.human, 'setCanonicalRotation');
    mgr.setCanonicalRotation('Head', [1, 2, 3]);
    expect(m).toHaveBeenCalledWith('Head', [1, 2, 3]);
    expect(h).toHaveBeenCalledWith('Head', [1, 2, 3]);
    await mgr.ready;
  });

  it('update drives BOTH bodies every frame', async () => {
    const mgr = new CharacterManager();
    const m = vi.spyOn(mgr.mannequin, 'update');
    const h = vi.spyOn(mgr.human, 'update');
    mgr.update(0.016);
    expect(m).toHaveBeenCalledWith(0.016);
    expect(h).toHaveBeenCalledWith(0.016);
    await mgr.ready;
  });
});

describe('body switching', () => {
  it('switches to the human when usable and back to the mannequin on demand', async () => {
    withHuman();
    const mgr = new CharacterManager();
    await mgr.ready;
    expect(mgr.setActive('human')).toBe('human');
    expect(mgr.human.object3D.visible).toBe(true);
    expect(mgr.mannequin.object3D.visible).toBe(false);
    expect(mgr.setActive('mannequin')).toBe('mannequin');
    expect(mgr.human.object3D.visible).toBe(false);
    expect(mgr.mannequin.object3D.visible).toBe(true);
  });

  it('refuses to activate an unusable human', async () => {
    const mgr = new CharacterManager();
    await mgr.ready;
    expect(mgr.setActive('human')).toBe('mannequin');
    expect(mgr.getActive()).toBe('mannequin');
    expect(mgr.mannequin.object3D.visible).toBe(true);
  });

  it('availableBodies reflects the human load outcome', async () => {
    const failed = new CharacterManager();
    await failed.ready;
    expect(failed.availableBodies()).toEqual(['mannequin']);

    withHuman();
    const ok = new CharacterManager();
    await ok.ready;
    expect(ok.availableBodies()).toEqual(['mannequin', 'human']);
  });
});

describe('joint queries and compat accessors', () => {
  it('hasJoint is true if EITHER body can pose the joint', async () => {
    withHuman();
    const mgr = new CharacterManager();
    await mgr.ready;
    expect(mgr.hasJoint('Head')).toBe(true);
    expect(mgr.hasJoint('LeftIndex2')).toBe(true);
    expect(mgr.hasJoint('Bogus')).toBe(false);
  });

  it('hasJoint works with an unusable human (mannequin only)', async () => {
    const mgr = new CharacterManager();
    await mgr.ready;
    expect(mgr.hasJoint('Head')).toBe(true);
    expect(mgr.hasJoint('Bogus')).toBe(false);
  });

  it('joints/getJoint proxy the mannequin (legacy interface)', async () => {
    const mgr = new CharacterManager();
    expect(mgr.joints).toBe(mgr.mannequin.joints);
    expect(mgr.getJoint('Head')).toBe(mgr.mannequin.getJoint('Head'));
    expect(mgr.getJoint('Bogus')).toBeUndefined();
    await mgr.ready;
  });
});
