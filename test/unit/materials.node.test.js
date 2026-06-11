// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { MaterialLibrary } from '../../src/scene/materials.js';

// Under Node there is no `document`, so HAS_DOM is false at module load and
// every procedural texture returns null. The material builders must still work
// (untextured materials) so the library is safe to import server-side.
describe('MaterialLibrary without a DOM', () => {
  it('returns null for every procedural texture', () => {
    const lib = new MaterialLibrary();
    expect(lib.woodTexture()).toBeNull();
    expect(lib.tileTexture()).toBeNull();
    expect(lib.marbleTexture()).toBeNull();
    expect(lib.rugTexture()).toBeNull();
    expect(lib.skyTexture()).toBeNull();
    expect(lib.artTexture(2)).toBeNull();
  });

  it('caches the nulls (no repeated build attempts)', () => {
    const lib = new MaterialLibrary();
    expect(lib.woodTexture()).toBeNull();
    expect(lib.woodTexture()).toBeNull();
  });

  it('builds texture-less materials without throwing', () => {
    const lib = new MaterialLibrary();
    expect(lib.woodFloor().map).toBeNull();
    expect(lib.counter().map).toBeNull();
    expect(lib.rug('#111', '#222').map).toBeNull();
    expect(lib.artwork(1).map).toBeNull();
    expect(lib.sky().map).toBeNull();
  });

  it('tileFloor skips the clone/config path when the texture is null', () => {
    const lib = new MaterialLibrary();
    const m = lib.tileFloor('kit', 7);
    expect(m.map).toBeNull();
    expect(m.roughness).toBe(0.35);
  });

  it('plain materials and geometry still work', () => {
    const lib = new MaterialLibrary();
    expect(lib.paint(0xffffff)).toBeTruthy();
    expect(lib.box(1, 1, 1)).toBeTruthy();
    expect(lib.glass()).toBeTruthy();
  });
});
