// @vitest-environment node
// =============================================================================
// nav.js — apartment nav/collision model: data integrity, roomAt, the collision
// resolver, and the NavGrid (occupancy, nearest-free, LOS smoothing, A*).
// =============================================================================
import { describe, it, expect } from 'vitest';
import {
  LAYOUT,
  BODY_RADIUS,
  colliders,
  walkableBounds,
  doorways,
  rooms,
  navWaypoints,
  roomAt,
  resolveCollision,
  NavGrid,
} from '../../src/scene/nav.js';

describe('static data integrity', () => {
  it('LAYOUT is a sane shell (min < max, positive ceiling/thickness)', () => {
    expect(LAYOUT.minX).toBeLessThan(LAYOUT.maxX);
    expect(LAYOUT.minZ).toBeLessThan(LAYOUT.maxZ);
    expect(LAYOUT.ceil).toBeGreaterThan(0);
    expect(LAYOUT.t).toBeGreaterThan(0);
    expect(BODY_RADIUS).toBeGreaterThan(0);
  });

  it('every collider is a well-formed AABB with a type and name', () => {
    expect(colliders.length).toBeGreaterThan(10);
    for (const c of colliders) {
      expect(c.minX, c.name).toBeLessThan(c.maxX);
      expect(c.minZ, c.name).toBeLessThan(c.maxZ);
      expect(['wall', 'furniture']).toContain(c.type);
      expect(typeof c.name).toBe('string');
    }
  });

  it('lists walls before furniture (resolver ordering contract)', () => {
    const firstFurniture = colliders.findIndex((c) => c.type === 'furniture');
    const lastWall = colliders.map((c) => c.type).lastIndexOf('wall');
    expect(firstFurniture).toBeGreaterThan(lastWall);
  });

  it('walkableBounds sits just inside the perimeter walls', () => {
    expect(walkableBounds.minX).toBeCloseTo(LAYOUT.minX + LAYOUT.t / 2, 10);
    expect(walkableBounds.maxX).toBeCloseTo(LAYOUT.maxX - LAYOUT.t / 2, 10);
    expect(walkableBounds.minZ).toBeCloseTo(LAYOUT.minZ + LAYOUT.t / 2, 10);
    expect(walkableBounds.maxZ).toBeCloseTo(LAYOUT.maxZ - LAYOUT.t / 2, 10);
  });

  it('doorway centers are physically open (a body fits through)', () => {
    for (const d of doorways) {
      const { x, z } = d.center;
      const res = resolveCollision(x, z, colliders, BODY_RADIUS);
      expect(Math.hypot(res.x - x, res.z - z), d.name).toBeLessThan(1e-9);
      expect(d.connects).toHaveLength(2);
    }
  });

  it('declares the five labelled rooms', () => {
    expect(rooms.map((r) => r.name).sort()).toEqual(
      ['bathroom', 'bedroom', 'dining', 'kitchen', 'living'].sort()
    );
    for (const r of rooms) {
      expect(r.rect.minX).toBeLessThan(r.rect.maxX);
      expect(r.rect.minZ).toBeLessThan(r.rect.maxZ);
    }
  });

  it('navWaypoints edges reference existing nodes', () => {
    for (const [a, b] of navWaypoints.edges) {
      expect(navWaypoints.nodes[a], a).toBeTruthy();
      expect(navWaypoints.nodes[b], b).toBeTruthy();
    }
    for (const n of Object.values(navWaypoints.nodes)) {
      expect(Number.isFinite(n.x)).toBe(true);
      expect(Number.isFinite(n.z)).toBe(true);
    }
  });
});

describe('roomAt', () => {
  it.each(rooms.map((r) => [r.name, (r.rect.minX + r.rect.maxX) / 2, (r.rect.minZ + r.rect.maxZ) / 2]))(
    'identifies %s from its rect center',
    (name, x, z) => {
      expect(roomAt(x, z)).toBe(name);
    }
  );

  it('falls back to the nearest room center for a point in no rect', () => {
    // (2, -1.8) sits in the gap between the kitchen (z<=-1.9) and dining (z>=-1.7).
    expect(roomAt(2, -1.8)).toBe('kitchen');
  });

  it('far outside the apartment still answers the nearest room', () => {
    const name = roomAt(999, 999);
    expect(rooms.map((r) => r.name)).toContain(name);
  });
});

describe('resolveCollision', () => {
  const box = { minX: -1, maxX: 1, minZ: -1, maxZ: 1, type: 'wall', name: 'box' };

  it('returns the input when there are no colliders (null or empty)', () => {
    expect(resolveCollision(3, 4, null)).toEqual({ x: 3, z: 4 });
    expect(resolveCollision(3, 4, [])).toEqual({ x: 3, z: 4 });
  });

  it('leaves a clear position untouched', () => {
    const r = resolveCollision(5, 5, [box], 0.25);
    expect(r).toEqual({ x: 5, z: 5 });
  });

  it('a circle exactly at distance r does not count as penetrating', () => {
    const r = resolveCollision(1.25, 0, [box], 0.25);
    expect(r).toEqual({ x: 1.25, z: 0 });
  });

  it('pushes a shallowly-overlapping circle straight out along the normal', () => {
    const r = resolveCollision(1.1, 0, [box], 0.25); // 0.1 from the face, needs 0.25
    expect(r.x).toBeCloseTo(1.25, 10);
    expect(r.z).toBeCloseTo(0, 10);
  });

  it.each([
    ['left', -0.9, 0.2, { x: -1.25, z: 0.2 }],
    ['right', 0.9, -0.2, { x: 1.25, z: -0.2 }],
    ['bottom (-Z)', 0.2, -0.9, { x: 0.2, z: -1.25 }],
    ['top (+Z)', -0.2, 0.9, { x: -0.2, z: 1.25 }],
  ])('pops a center INSIDE the box out the nearest face (%s)', (_side, x, z, want) => {
    const r = resolveCollision(x, z, [box], 0.25);
    expect(r.x).toBeCloseTo(want.x, 10);
    expect(r.z).toBeCloseTo(want.z, 10);
  });

  it('preserves sliding: tangential position is unchanged when pushed out', () => {
    const r = resolveCollision(1.2, 0.5, [box], 0.25);
    expect(r.z).toBeCloseTo(0.5, 10); // motion along the wall kept
    expect(r.x).toBeCloseTo(1.25, 10); // penetration removed
  });

  it('relaxes corners where two colliders meet (multi-pass settle)', () => {
    const boxB = { minX: 1, maxX: 3, minZ: -3, maxZ: -0.8, type: 'wall', name: 'b' };
    const r = resolveCollision(1.05, -0.9, [box, boxB], 0.25);
    // Ends fully clear of BOTH boxes.
    for (const c of [box, boxB]) {
      const cx = Math.min(Math.max(r.x, c.minX), c.maxX);
      const cz = Math.min(Math.max(r.z, c.minZ), c.maxZ);
      expect(Math.hypot(r.x - cx, r.z - cz)).toBeGreaterThanOrEqual(0.25 - 1e-9);
    }
  });

  it('defaults the radius to BODY_RADIUS', () => {
    const r = resolveCollision(1 + BODY_RADIUS - 0.01, 0, [box]);
    expect(r.x).toBeCloseTo(1 + BODY_RADIUS, 10);
  });
});

describe('NavGrid — small synthetic world', () => {
  // 4x4m floor with a 1x2m pillar in the middle-left.
  const bounds = { minX: 0, maxX: 4, minZ: 0, maxZ: 4 };
  const pillar = { minX: 1.5, maxX: 2.5, minZ: 1, maxZ: 3, type: 'furniture', name: 'pillar' };
  const grid = () => new NavGrid([pillar], bounds, { cellSize: 0.1, radius: 0.25 });

  it('defaults cellSize/radius when no opts are given', () => {
    const g = new NavGrid([pillar], bounds);
    expect(g.cell).toBe(0.1);
    expect(g.radius).toBe(BODY_RADIUS);
    const g2 = new NavGrid(null, bounds); // null colliders -> []
    expect(g2.colliders).toEqual([]);
  });

  it('builds an occupancy grid with inflated obstacles', () => {
    const g = grid();
    expect(g.isFreeCell(g.colOf(0.5), g.rowOf(0.5))).toBe(true); // open corner
    expect(g.isFreeCell(g.colOf(2.0), g.rowOf(2.0))).toBe(false); // inside pillar
    expect(g.isFreeCell(g.colOf(1.3), g.rowOf(2.0))).toBe(false); // within inflation radius
    expect(g.isFreeCell(g.colOf(0.1), g.rowOf(0.1))).toBe(false); // within shrunk bounds margin
  });

  it('isFreeCell rejects out-of-range cells', () => {
    const g = grid();
    expect(g.isFreeCell(-1, 0)).toBe(false);
    expect(g.isFreeCell(0, -1)).toBe(false);
    expect(g.isFreeCell(g.cols, 0)).toBe(false);
    expect(g.isFreeCell(0, g.rows)).toBe(false);
  });

  it('colOf/rowOf clamp out-of-bounds coordinates', () => {
    const g = grid();
    expect(g.colOf(-99)).toBe(0);
    expect(g.colOf(99)).toBe(g.cols - 1);
    expect(g.rowOf(-99)).toBe(0);
    expect(g.rowOf(99)).toBe(g.rows - 1);
  });

  it('nearestClear returns the same cell when already free', () => {
    const g = grid();
    const p = g.nearestClear(0.55, 0.55);
    expect(Math.hypot(p.x - 0.55, p.z - 0.55)).toBeLessThan(g.cell);
  });

  it('nearestClear spirals out of a blocked spot', () => {
    const g = grid();
    const p = g.nearestClear(2.0, 2.0); // pillar center
    expect(g.isFreeCell(g.colOf(p.x), g.rowOf(p.z))).toBe(true);
    // Closest free cell is just past the inflated pillar edge.
    expect(Math.hypot(p.x - 2.0, p.z - 2.0)).toBeLessThan(1.4);
  });

  it('nearestClear falls back to a bounds clamp when EVERYTHING is blocked', () => {
    const everything = { minX: -1, maxX: 5, minZ: -1, maxZ: 5, type: 'wall', name: 'all' };
    const g = new NavGrid([everything], bounds, { cellSize: 0.5, radius: 0.25 });
    const p = g.nearestClear(2, 2);
    expect(p.x).toBeGreaterThanOrEqual(g.bMinX);
    expect(p.x).toBeLessThanOrEqual(g.bMaxX);
    expect(p.z).toBeGreaterThanOrEqual(g.bMinZ);
    expect(p.z).toBeLessThanOrEqual(g.bMaxZ);
  });

  it('lineClear sees along open floor and not through the pillar', () => {
    const g = grid();
    expect(g.lineClear(0.5, 0.5, 0.5, 3.5)).toBe(true);
    expect(g.lineClear(0.5, 2.0, 3.5, 2.0)).toBe(false); // crosses the pillar
  });

  it('smooth passes 1-2 points through and drops redundant midpoints', () => {
    const g = grid();
    const two = [{ x: 0.5, z: 0.5 }, { x: 0.5, z: 3 }];
    expect(g.smooth(two)).toBe(two);
    const askew = [
      { x: 0.5, z: 0.5 },
      { x: 0.5, z: 1.5 },
      { x: 0.5, z: 2.5 },
      { x: 0.5, z: 3.5 },
    ];
    expect(g.smooth(askew)).toHaveLength(2);
  });

  it('findPath: trivial same-cell path returns [start, cellCenter]', () => {
    const g = grid();
    const res = g.findPath(0.52, 0.52, 0.53, 0.53);
    expect(res.reached).toBe(true);
    expect(res.points).toHaveLength(2);
    expect(res.points[0]).toEqual({ x: 0.52, z: 0.52 });
  });

  it('findPath: a clear straight route smooths to its two endpoints', () => {
    const g = grid();
    const res = g.findPath(0.5, 0.5, 0.5, 3.5);
    expect(res.reached).toBe(true);
    expect(res.points).toHaveLength(2);
    // Ends at the goal cell's center (within one cell of the request).
    expect(Math.hypot(res.points.at(-1).x - 0.5, res.points.at(-1).z - 3.5)).toBeLessThan(0.12);
  });

  it('findPath: routes AROUND the pillar, never through it', () => {
    const g = grid();
    const res = g.findPath(0.5, 2.0, 3.5, 2.0);
    expect(res.reached).toBe(true);
    // Every consecutive segment must be line-clear (no corner cutting / clipping).
    for (let i = 1; i < res.points.length; i++) {
      const a = res.points[i - 1];
      const b = res.points[i];
      expect(g.lineClear(a.x, a.z, b.x, b.z)).toBe(true);
    }
    expect(res.points.length).toBeGreaterThan(2); // had to deviate
  });

  it('findPath: blocked endpoints are snapped to the nearest free cell', () => {
    const g = grid();
    const res = g.findPath(2.0, 2.0, 0.5, 0.5); // start inside the pillar
    expect(res.reached).toBe(true);
    const res2 = g.findPath(0.5, 0.5, 2.0, 2.0); // goal inside the pillar
    expect(res2.reached).toBe(true);
    const last = res2.points.at(-1);
    expect(g.isFreeCell(g.colOf(last.x), g.rowOf(last.z))).toBe(true);
  });

  it('findPath: an unreachable goal returns the best-effort closest path', () => {
    // Seal off the right half with a full-height wall the body cannot pass.
    const wall = { minX: 2.9, maxX: 3.1, minZ: -1, maxZ: 5, type: 'wall', name: 'seal' };
    const g = new NavGrid([wall], bounds, { cellSize: 0.1, radius: 0.25 });
    const res = g.findPath(0.5, 2.0, 3.8, 2.0);
    expect(res.reached).toBe(false);
    const last = res.points.at(-1);
    expect(last.x).toBeLessThan(2.9); // stopped on the near side...
    expect(last.x).toBeGreaterThan(1.5); // ...as close to the wall as it could get
  });

  it('findPath works on the REAL apartment between rooms (through doorways)', () => {
    const g = new NavGrid(colliders, walkableBounds, { cellSize: 0.1, radius: BODY_RADIUS });
    const living = { x: -2.4, z: 1.6 };
    const bedroom = { x: -3.0, z: -1.6 };
    const res = g.findPath(living.x, living.z, bedroom.x, bedroom.z);
    expect(res.reached).toBe(true);
    for (let i = 1; i < res.points.length; i++) {
      const a = res.points[i - 1];
      const b = res.points[i];
      expect(g.lineClear(a.x, a.z, b.x, b.z)).toBe(true);
    }
    // The route passes through the bedroom doorway band (z ~ -0.9).
    const crossings = res.points.filter((p) => Math.abs(p.z - LAYOUT.bedDivZ) < 0.6);
    expect(crossings.length).toBeGreaterThan(0);
  });
});
