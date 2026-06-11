// =============================================================================
// PoseEngine.navmock.test.js — exercises the computeBounds fallback + the
// "no apartment nav model" branches by mocking nav.js so the default colliders
// and walkableBounds are ABSENT (keeping the real algorithms intact).
// =============================================================================
import { describe, it, expect, vi } from 'vitest';

// Make the module-level APT_COLLIDERS (colliders) and APT_BOUNDS (walkableBounds)
// undefined so the constructor takes its fallback paths; keep NavGrid /
// resolveCollision / roomAt / BODY_RADIUS real.
vi.mock('../../src/scene/nav.js', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, colliders: undefined, walkableBounds: undefined };
});

import { PoseEngine } from '../../src/character/PoseEngine.js';
import { fakeCharacter } from '../helpers/fakes.js';

const DEFAULT_BOUNDS = { minX: -5.5, maxX: 5.5, minZ: -4.0, maxZ: 4.0 };
const MARGIN = 0.7;

describe('computeBounds — via constructor fallback (no nav model)', () => {
  it('defaults colliders to [] when the apartment colliders are absent', () => {
    const pe = new PoseEngine(fakeCharacter(), { a: { x: 1, z: 1 } });
    expect(pe._colliders).toEqual([]);
    expect(pe._walls).toEqual([]);
    expect(pe._furniture).toEqual([]);
    expect(pe._nav).toBeNull();
  });

  it('computes bounds from the location bounding box (+margin)', () => {
    const locations = {
      a: null, // skipped (falsy)
      b: { x: 1, z: 2 },
      c: { x: -3, z: 5 },
      d: { faceDeg: 9 }, // no numeric coords -> ignored
    };
    const pe = new PoseEngine(fakeCharacter(), locations);
    expect(pe._bounds).toEqual({
      minX: -3 - MARGIN,
      maxX: 1 + MARGIN,
      minZ: 2 - MARGIN,
      maxZ: 5 + MARGIN,
    });
  });

  it('uses only-X or only-Z coords independently', () => {
    const pe = new PoseEngine(fakeCharacter(), { a: { x: 4 }, b: { z: -2 }, c: { x: -1, z: 6 } });
    expect(pe._bounds).toEqual({
      minX: -1 - MARGIN,
      maxX: 4 + MARGIN,
      minZ: -2 - MARGIN,
      maxZ: 6 + MARGIN,
    });
  });

  it('falls back to DEFAULT_BOUNDS when no location has finite coords', () => {
    const pe = new PoseEngine(fakeCharacter(), { ghost: { faceDeg: 1 }, none: null });
    expect(pe._bounds).toEqual(DEFAULT_BOUNDS);
  });

  it('falls back to DEFAULT_BOUNDS for empty locations', () => {
    const pe = new PoseEngine(fakeCharacter(), {});
    expect(pe._bounds).toEqual(DEFAULT_BOUNDS);
  });

  it('returns DEFAULT_BOUNDS when only one axis is finite (X but no Z)', () => {
    const pe = new PoseEngine(fakeCharacter(), { a: { x: 2 } });
    expect(pe._bounds).toEqual(DEFAULT_BOUNDS);
  });

  it('disables nav even with custom colliders when bounds are absent', () => {
    const colliders = [{ minX: 0, maxX: 1, minZ: 0, maxZ: 1, type: 'furniture', name: 'b' }];
    const pe = new PoseEngine(fakeCharacter(), { a: { x: 1, z: 1 } }, { colliders });
    expect(pe._colliders).toBe(colliders);
    expect(pe._nav).toBeNull(); // colliders present, but no bounds -> no grid
    expect(pe._bounds).toEqual({ minX: 1 - MARGIN, maxX: 1 + MARGIN, minZ: 1 - MARGIN, maxZ: 1 + MARGIN });
  });

  it('still runs apply()/update() without a nav model (clamped straight path)', () => {
    const pe = new PoseEngine(fakeCharacter(), { spot: { x: 3, z: 0, faceDeg: 0 } });
    expect(() => {
      pe.apply({ moveTo: { target: 'spot' } });
      for (let i = 0; i < 200; i++) pe.update(0.05);
    }).not.toThrow();
    // Reached (or clamped toward) the destination along +X.
    expect(pe.root.x).toBeGreaterThan(0.5);
  });
});
