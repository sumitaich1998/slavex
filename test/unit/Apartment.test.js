import { describe, it, expect, vi, afterEach } from 'vitest';
import * as THREE from 'three';
import * as AptModule from '../../src/scene/Apartment.js';
import {
  colliders as NAV_COLLIDERS,
  walkableBounds as NAV_BOUNDS,
} from '../../src/scene/nav.js';

const { Apartment } = AptModule;

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Apartment — construction', () => {
  // Construct once for the read-only structural assertions (it's deterministic).
  const apt = new Apartment();

  it('exposes a named THREE.Group with all the room groups', () => {
    expect(apt.object3D).toBeInstanceOf(THREE.Group);
    expect(apt.object3D.name).toBe('Apartment');
    for (const g of ['Floor', 'Shell', 'Living', 'Kitchen', 'Dining', 'Bedroom', 'Bathroom']) {
      expect(apt.object3D.getObjectByName(g)).toBeTruthy();
    }
  });

  it('re-exports the nav model', () => {
    expect(AptModule.colliders).toBe(NAV_COLLIDERS);
    expect(AptModule.walkableBounds).toBe(NAV_BOUNDS);
    expect(AptModule.doorways).toHaveLength(2);
    expect(AptModule.rooms).toHaveLength(5);
    expect(AptModule.navWaypoints.nodes).toBeTruthy();
    expect(AptModule.BODY_RADIUS).toBe(0.25);
  });

  it('keeps the nav contract fields on the instance', () => {
    expect(apt.walkableBounds).toBe(NAV_BOUNDS);
    expect(apt.doorways).toHaveLength(2);
    expect(apt.rooms).toHaveLength(5);
  });

  describe('locations', () => {
    it('includes the documented standing spots', () => {
      for (const name of [
        'center', 'livingRoom', 'couch', 'coffeeTable', 'kitchen', 'fridge', 'stove', 'sink',
        'diningTable', 'bedroom', 'bed', 'desk', 'wardrobe', 'bathroom', 'toilet', 'window', 'frontDoor',
      ]) {
        const l = apt.locations[name];
        expect(l, name).toBeTruthy();
        expect(typeof l.x).toBe('number');
        expect(typeof l.z).toBe('number');
        expect(typeof l.faceDeg).toBe('number');
      }
    });

    it.each([
      ['couchSeat', 0.5],
      ['diningChair', 0.49],
      ['deskChair', 0.49],
      ['toiletSeat', 0.45],
      ['stool', 0.66],
    ])('defines the %s sit anchor with seatHeight %s', (name, seatHeight) => {
      expect(apt.locations[name]).toMatchObject({ kind: 'sit', seatHeight });
    });

    it('defines the bedLie lie anchor', () => {
      expect(apt.locations.bedLie).toMatchObject({ kind: 'lie', lieHeight: 0.67 });
    });
  });

  describe('derived colliders', () => {
    it('keeps the LAYOUT walls exactly', () => {
      const walls = apt.colliders.filter((c) => c.type === 'wall');
      expect(walls).toEqual(NAV_COLLIDERS.filter((c) => c.type === 'wall'));
    });

    it('measures furniture footprints off the live meshes (merged per name)', () => {
      const byName = new Map(apt.colliders.filter((c) => c.type === 'furniture').map((c) => [c.name, c]));
      for (const name of ['sofa', 'coffeeTable', 'tvConsole', 'bookshelf', 'kitchenCounter', 'kitchenIsland', 'diningTable', 'bed', 'wardrobe', 'desk', 'toilet', 'vanity', 'shower']) {
        const c = byName.get(name);
        expect(c, name).toBeTruthy();
        expect(c.minX).toBeLessThan(c.maxX);
        expect(c.minZ).toBeLessThan(c.maxZ);
      }
      // exactly one merged collider per furniture name
      const names = apt.colliders.filter((c) => c.type === 'furniture').map((c) => c.name);
      expect(new Set(names).size).toBe(names.length);
    });

    it('includes per-chair and plant footprints from tagged groups', () => {
      const names = apt.colliders.map((c) => c.name);
      for (const n of ['diningChairN', 'diningChairS', 'diningChairW', 'diningChairE', 'deskChair', 'plantLiving', 'plantCorner', 'nightstandL', 'nightstandR']) {
        expect(names).toContain(n);
      }
    });

    it('keeps the bedroom/bathroom doorways walkable (no collider closes them)', () => {
      for (const d of AptModule.doorways) {
        const cx = d.center.x;
        const cz = d.center.z;
        for (const c of apt.colliders) {
          const inside = cx >= c.minX && cx <= c.maxX && cz >= c.minZ && cz <= c.maxZ;
          expect(inside, `${c.name} blocks ${d.name}`).toBe(false);
        }
      }
    });
  });

  describe('surfaces', () => {
    it('measures every standable top off its tagged meshes', () => {
      const byName = new Map(apt.surfaces.map((s) => [s.name, s]));
      const expectTop = (name, approx) => {
        const s = byName.get(name);
        expect(s, name).toBeTruthy();
        expect(s.kind).toBe('stand');
        expect(s.topHeight).toBeGreaterThan(approx - 0.15);
        expect(s.topHeight).toBeLessThan(approx + 0.15);
        expect(s.footprint.w).toBeGreaterThan(0);
        expect(s.footprint.d).toBeGreaterThan(0);
      };
      expectTop('tableTop', 0.77);
      expectTop('coffeeTableTop', 0.45);
      expectTop('islandTop', 0.95);
      expectTop('counterTop', 0.95);
      expectTop('deskTop', 0.75);
      expectTop('bedTop', 0.67);
      expectTop('couchTop', 0.51);
      expectTop('stoolTop', 0.69);
    });

    it('applies the per-surface facing definitions (default 0 for unknown)', () => {
      const byName = new Map(apt.surfaces.map((s) => [s.name, s]));
      expect(byName.get('counterTop').faceDeg).toBe(180);
      expect(byName.get('deskTop').faceDeg).toBe(90);
      expect(byName.get('couchTop').faceDeg).toBe(-90);
      expect(byName.get('tableTop').faceDeg).toBe(0);
    });

    it('folds the sit/lie anchors into the uniform surface list', () => {
      const byName = new Map(apt.surfaces.map((s) => [s.name, s]));
      expect(byName.get('couchSeat')).toMatchObject({ kind: 'sit', topHeight: 0.5, footprint: { w: 0.45, d: 0.45 } });
      expect(byName.get('bedLie')).toMatchObject({ kind: 'lie', topHeight: 0.67, footprint: { w: 1.6, d: 2.0 } });
      expect(byName.get('stool')).toMatchObject({ kind: 'sit', topHeight: 0.66 });
    });

    it('publishes the surfaces of the LAST-constructed apartment on the module export', () => {
      const fresh = new Apartment();
      expect(AptModule.surfaces).toBe(fresh.surfaces);
      expect(AptModule.surfaces.length).toBeGreaterThan(10);
    });
  });
});

describe('Apartment — builder helpers (direct)', () => {
  const apt = new Apartment();
  const scratch = () => new THREE.Group();

  it('skips overhead-only col meshes (lintels never close a walkway)', () => {
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(1, 0.2, 0.2), new THREE.MeshStandardMaterial());
    lintel.position.set(0, 2.4, 0); // entirely above COLLIDER_OVERHEAD_Y
    lintel.userData.col = 'overheadThing';
    apt.object3D.add(lintel);
    try {
      const cols = apt._deriveColliders();
      expect(cols.find((c) => c.name === 'overheadThing')).toBeUndefined();
    } finally {
      apt.object3D.remove(lintel);
    }
  });

  it('skips surf-tagged objects with an empty (non-finite) AABB', () => {
    const ghost = new THREE.Group(); // no geometry -> empty Box3
    ghost.userData.surf = 'ghostTop';
    apt.object3D.add(ghost);
    try {
      const surfs = apt._deriveSurfaces();
      expect(surfs.find((s) => s.name === 'ghostTop')).toBeUndefined();
    } finally {
      apt.object3D.remove(ghost);
    }
  });

  it('defaults an unknown standable surface to faceDeg 0', () => {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.5), new THREE.MeshStandardMaterial());
    slab.position.set(0, 1, 0);
    slab.userData.surf = 'customTop';
    apt.object3D.add(slab);
    try {
      const surfs = apt._deriveSurfaces();
      const custom = surfs.find((s) => s.name === 'customTop');
      expect(custom).toMatchObject({ kind: 'stand', faceDeg: 0 });
      expect(custom.topHeight).toBeCloseTo(1.05, 3);
    } finally {
      apt.object3D.remove(slab);
    }
  });

  it('_buildSurfaces skips falsy locations and defaults missing faceDeg to 0', () => {
    const saved = { ...apt.locations };
    try {
      apt.locations.nullSpot = null;
      apt.locations.facelessSit = { x: 0, z: 0, kind: 'sit', seatHeight: 0.4 };
      apt.locations.facelessLie = { x: 0, z: 0, kind: 'lie', lieHeight: 0.5 };
      const surfs = apt._buildSurfaces();
      expect(surfs.find((s) => s.name === 'nullSpot')).toBeUndefined();
      expect(surfs.find((s) => s.name === 'facelessSit').faceDeg).toBe(0);
      expect(surfs.find((s) => s.name === 'facelessLie').faceDeg).toBe(0);
    } finally {
      apt.locations = saved;
    }
  });

  it('_fillWall tolerates null openings (one solid slab)', () => {
    const p = scratch();
    apt._fillWall(p, 'NS', 0, 0, 2, 2.7, 0.12, null, apt.lib.paint(0xffffff));
    expect(p.children).toHaveLength(1);
    expect(p.children[0].name).toBe('wall');
  });

  it('_fillWall skips sill/header segments for a full-height opening', () => {
    const p = scratch();
    // Opening with y0=0 (no sill) and y1=top (no header), flush to the END of
    // the span (no trailing segment either) -> only the leading segment remains.
    apt._fillWall(p, 'EW', 0, 0, 2, 2.7, 0.12, [{ min: 1, max: 2, y0: 0, y1: 2.7 }], apt.lib.paint(0xffffff));
    expect(p.children).toHaveLength(1);
  });

  it('_fillWall handles an opening flush with the wall start (no leading slab)', () => {
    const p = scratch();
    apt._fillWall(p, 'EW', 0, 0, 2, 2.7, 0.12, [{ min: 0, max: 1, y0: 0.5, y1: 2.0 }], apt.lib.paint(0xffffff));
    // sill + header + trailing slab; no leading segment before the opening.
    expect(p.children).toHaveLength(3);
  });

  it('_fillWall drops zero-area segments (degenerate opening)', () => {
    const p = scratch();
    // min===max creates 0-length sill/header segments that must be skipped.
    apt._fillWall(p, 'NS', 0, 0, 2, 2.7, 0.12, [{ min: 1, max: 1, y0: 0.5, y1: 2.0 }], apt.lib.paint(0xffffff));
    // Leading [0,1] + trailing [1,2] slabs only.
    expect(p.children).toHaveLength(2);
  });

  it('_doorCasing draws the NS orientation', () => {
    const p = scratch();
    apt._doorCasing(p, 'NS', -6, 0, 1, 2.05);
    expect(p.children).toHaveLength(3);
  });

  it('_addArt hangs art on NS walls facing inward from either side', () => {
    const left = scratch();
    apt._addArt(left, 'NS', -6, 0, 1.5, 1.0, 0.7, 1); // -X wall -> faces +X
    const right = scratch();
    apt._addArt(right, 'NS', 6, 0, 1.5, 1.0, 0.7, 2); // +X wall -> faces -X
    const artLeft = left.children.find((c) => c.geometry?.type === 'PlaneGeometry');
    const artRight = right.children.find((c) => c.geometry?.type === 'PlaneGeometry');
    expect(artLeft.rotation.y).toBeCloseTo(Math.PI / 2, 10);
    expect(artRight.rotation.y).toBeCloseTo(-Math.PI / 2, 10);
  });

  it('_cyl applies an optional Y rotation', () => {
    const p = scratch();
    const m = apt._cyl(p, 0, 0, 0, 0.1, 0.1, 1, apt.lib.chrome(), { ry: 0.5 });
    expect(m.rotation.y).toBe(0.5);
  });

  it('_fillShelfBooks with one shelf renders zero instances (no colors)', () => {
    const p = scratch();
    apt._fillShelfBooks(p, 0, 0, 1.5, 2.0, 1, 0.32);
    const im = p.children.find((c) => c.isInstancedMesh);
    expect(im.count).toBe(0);
    expect(im.instanceColor).toBeNull();
  });

  it('_buildChair without a collider name leaves the group untagged', () => {
    const p = scratch();
    apt._buildChair(p, 0, 0, 0, undefined);
    const chair = p.children[p.children.length - 1];
    expect(chair.userData.col).toBeUndefined();
  });
});

describe('Apartment — defensive fallbacks', () => {
  it('falls back to the static nav colliders (and empty surfaces) when measuring throws', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const boom = vi.spyOn(THREE.Box3.prototype, 'setFromObject').mockImplementation(() => {
      throw new Error('AABB exploded');
    });
    try {
      const apt = new Apartment();
      expect(apt.colliders).toBe(NAV_COLLIDERS); // static fallback set
      expect(apt.surfaces).toEqual([]);
      expect(warn).toHaveBeenCalledWith('[Apartment] collider derivation failed; using static nav set', expect.any(Error));
      expect(warn).toHaveBeenCalledWith('[Apartment] surface derivation failed', expect.any(Error));
    } finally {
      boom.mockRestore();
      warn.mockRestore();
    }
  });

  it('skips meshes with non-finite AABBs instead of failing the whole derivation', () => {
    const real = THREE.Box3.prototype.setFromObject;
    let first = true;
    const spy = vi.spyOn(THREE.Box3.prototype, 'setFromObject').mockImplementation(function (o) {
      real.call(this, o);
      if (first) {
        // Poison only the very first measured box -> that mesh is skipped.
        this.min.x = NaN;
        this.max.x = NaN;
        first = false;
      }
      return this;
    });
    try {
      const apt = new Apartment();
      expect(apt.colliders.filter((c) => c.type === 'furniture').length).toBeGreaterThan(5);
    } finally {
      spy.mockRestore();
    }
  });
});
