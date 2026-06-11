import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { MaterialLibrary } from '../../src/scene/materials.js';

// jsdom + the canvas-2D stub => HAS_DOM is true and the procedural textures
// actually run their drawing code (on the no-op context).
describe('MaterialLibrary — geometry cache', () => {
  it('builds and caches box geometry by dimensions', () => {
    const lib = new MaterialLibrary();
    const a = lib.box(1, 2, 3);
    expect(a).toBeInstanceOf(THREE.BoxGeometry);
    expect(lib.box(1, 2, 3)).toBe(a); // cache hit
    expect(lib.box(1, 2, 3.001)).not.toBe(a); // different key
  });

  it('builds a rounded box with displaced vertices and recomputed normals', () => {
    const lib = new MaterialLibrary();
    const g = lib.roundedBox(1, 1, 1, 0.1);
    expect(g).toBeInstanceOf(THREE.BoxGeometry);
    expect(lib.roundedBox(1, 1, 1, 0.1)).toBe(g);
    // Corner vertices must be pulled inside the sharp-corner radius.
    const pos = g.attributes.position;
    let maxCorner = 0;
    for (let i = 0; i < pos.count; i++) {
      const v = Math.abs(pos.getX(i)) + Math.abs(pos.getY(i)) + Math.abs(pos.getZ(i));
      maxCorner = Math.max(maxCorner, v);
    }
    expect(maxCorner).toBeLessThan(1.5); // a hard box corner would sum to 1.5 exactly
  });

  it('roundedBox honors custom radius + segment parameters', () => {
    const lib = new MaterialLibrary();
    const g1 = lib.roundedBox(1, 1, 1);
    const g2 = lib.roundedBox(1, 1, 1, 0.04, 3);
    expect(g1).not.toBe(g2);
  });

  it('roundedBox with radius 0 keeps every vertex in place (sharp box)', () => {
    const lib = new MaterialLibrary();
    const g = lib.roundedBox(1, 1, 1, 0);
    const pos = g.attributes.position;
    let maxAbs = 0;
    for (let i = 0; i < pos.count; i++) {
      maxAbs = Math.max(maxAbs, Math.abs(pos.getX(i)), Math.abs(pos.getY(i)), Math.abs(pos.getZ(i)));
    }
    expect(maxAbs).toBeCloseTo(0.5, 10); // unmoved hard-box corners
  });

  it('builds cylinders, spheres and planes with cached defaults', () => {
    const lib = new MaterialLibrary();
    expect(lib.cyl(0.1, 0.2, 1)).toBeInstanceOf(THREE.CylinderGeometry);
    expect(lib.cyl(0.1, 0.2, 1)).toBe(lib.cyl(0.1, 0.2, 1));
    expect(lib.cyl(0.1, 0.2, 1, 12)).not.toBe(lib.cyl(0.1, 0.2, 1));
    expect(lib.sphere(0.5)).toBeInstanceOf(THREE.SphereGeometry);
    expect(lib.sphere(0.5)).toBe(lib.sphere(0.5));
    expect(lib.sphere(0.5, 8)).not.toBe(lib.sphere(0.5));
    expect(lib.plane(2, 3)).toBeInstanceOf(THREE.PlaneGeometry);
    expect(lib.plane(2, 3)).toBe(lib.plane(2, 3));
  });
});

describe('MaterialLibrary — material cache', () => {
  it('std caches by key', () => {
    const lib = new MaterialLibrary();
    const m = lib.std('k', { color: 0xff0000 });
    expect(m).toBeInstanceOf(THREE.MeshStandardMaterial);
    expect(lib.std('k', { color: 0x00ff00 })).toBe(m); // same key wins
  });

  it.each([
    ['paint', (lib) => lib.paint(0xff0000)],
    ['paint custom', (lib) => lib.paint(0xff0000, 0.5, 0.1)],
    ['wood', (lib) => lib.wood(0x885533)],
    ['wood custom roughness', (lib) => lib.wood(0x885533, 0.3)],
    ['fabric', (lib) => lib.fabric(0x445566)],
    ['metal', (lib) => lib.metal(0xcccccc)],
    ['metal custom', (lib) => lib.metal(0xcccccc, 0.2, 0.7)],
    ['ceramic', (lib) => lib.ceramic()],
    ['ceramic custom', (lib) => lib.ceramic(0xeeeeee, 0.3)],
    ['leaf', (lib) => lib.leaf()],
    ['leaf custom', (lib) => lib.leaf(0x226622)],
  ])('%s returns a cached standard material', (_l, make) => {
    const lib = new MaterialLibrary();
    const m = make(lib);
    expect(m).toBeInstanceOf(THREE.MeshStandardMaterial);
    expect(make(lib)).toBe(m);
  });

  it('chrome is a singleton polished metal', () => {
    const lib = new MaterialLibrary();
    const c = lib.chrome();
    expect(c.metalness).toBe(1.0);
    expect(lib.chrome()).toBe(c);
  });

  it('glass is a transparent physical material', () => {
    const lib = new MaterialLibrary();
    const g = lib.glass();
    expect(g).toBeInstanceOf(THREE.MeshPhysicalMaterial);
    expect(g.transparent).toBe(true);
    expect(g.depthWrite).toBe(false);
    expect(lib.glass()).toBe(g);
    expect(lib.glass(0xffffff, 0.5)).not.toBe(g);
  });

  it('emissive glows with the given color/intensity', () => {
    const lib = new MaterialLibrary();
    const e = lib.emissive(0xffaa00, 1.5);
    expect(e.emissiveIntensity).toBe(1.5);
    expect(lib.emissive(0xffaa00, 1.5)).toBe(e);
    const def = lib.emissive(0xffaa00);
    expect(def.emissiveIntensity).toBe(2.2);
  });

  it('sky is an unlit basic material with the sky texture', () => {
    const lib = new MaterialLibrary();
    const s = lib.sky();
    expect(s).toBeInstanceOf(THREE.MeshBasicMaterial);
    expect(s.map).toBeInstanceOf(THREE.CanvasTexture);
    expect(lib.sky()).toBe(s);
  });
});

describe('MaterialLibrary — textured PBR materials (DOM present)', () => {
  it('woodFloor uses a repeating wood canvas texture', () => {
    const lib = new MaterialLibrary();
    const m = lib.woodFloor();
    expect(m.map).toBeInstanceOf(THREE.CanvasTexture);
    expect(m.map.repeat.x).toBe(6);
    expect(lib.woodFloor()).toBe(m);
  });

  it('tileFloor clones the shared tile texture per zone', () => {
    const lib = new MaterialLibrary();
    const kitchen = lib.tileFloor('kit', 7);
    const bath = lib.tileFloor('bath', 5, 0xdfe6ea);
    expect(kitchen).not.toBe(bath);
    expect(kitchen.map).toBeInstanceOf(THREE.Texture);
    expect(kitchen.map.repeat.x).toBe(7);
    expect(bath.map.repeat.x).toBe(5);
    expect(kitchen.map).not.toBe(bath.map); // cloned per material
    expect(lib.tileFloor('kit', 7)).toBe(kitchen); // cached by key
  });

  it('counter uses the marble texture', () => {
    const lib = new MaterialLibrary();
    const m = lib.counter();
    expect(m.map).toBeInstanceOf(THREE.CanvasTexture);
    expect(lib.counter()).toBe(m);
  });

  it('rug + artwork build patterned canvas textures', () => {
    const lib = new MaterialLibrary();
    const r = lib.rug('#b0463a', '#e7dcc4');
    expect(r.map).toBeInstanceOf(THREE.CanvasTexture);
    expect(lib.rug('#b0463a', '#e7dcc4')).toBe(r);
    const a1 = lib.artwork(1);
    const a2 = lib.artwork(2);
    const a3 = lib.artwork(3); // exercises each palette (seed % 3)
    expect(a1.map).toBeInstanceOf(THREE.CanvasTexture);
    expect(a1).not.toBe(a2);
    expect(a2).not.toBe(a3);
    expect(lib.artwork(1)).toBe(a1);
  });

  it('caches raw textures by key (wood repeats differ -> distinct)', () => {
    const lib = new MaterialLibrary();
    const t1 = lib.woodTexture(6, 6);
    expect(lib.woodTexture(6, 6)).toBe(t1);
    expect(lib.woodTexture(2, 2)).not.toBe(t1);
    expect(lib.tileTexture()).toBe(lib.tileTexture());
    expect(lib.marbleTexture()).toBe(lib.marbleTexture());
    expect(lib.rugTexture()).toBe(lib.rugTexture());
    expect(lib.rugTexture('#111111', '#222222')).not.toBe(lib.rugTexture());
    expect(lib.skyTexture()).toBe(lib.skyTexture());
    expect(lib.artTexture()).toBe(lib.artTexture(1));
  });
});
