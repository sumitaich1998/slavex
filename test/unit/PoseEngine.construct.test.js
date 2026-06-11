// =============================================================================
// PoseEngine.construct.test.js — constructor wiring + grounding setup.
// =============================================================================
import { describe, it, expect, beforeEach } from 'vitest';
import { PoseEngine } from '../../src/character/PoseEngine.js';
import { REST_POSE } from '../../src/character/rig.js';
import {
  colliders as APT_COLLIDERS,
  walkableBounds as APT_BOUNDS,
  BODY_RADIUS,
} from '../../src/scene/nav.js';
import { fakeCharacter } from '../helpers/fakes.js';

const LOCS = {
  kitchen: { x: 1, z: -3.2, faceDeg: 0 },
  living: { x: -2.4, z: 1.6, faceDeg: 180 },
};

describe('PoseEngine constructor — defaults (no opts)', () => {
  let char;
  let pe;
  beforeEach(() => {
    char = fakeCharacter();
    pe = new PoseEngine(char, LOCS);
  });

  it('stores the character + locations', () => {
    expect(pe.character).toBe(char);
    expect(pe.locations).toBe(LOCS);
  });

  it('defaults surfaces to an empty array', () => {
    expect(pe.surfaces).toEqual([]);
  });

  it('falls back to the apartment colliders when none supplied', () => {
    expect(pe._colliders).toBe(APT_COLLIDERS);
    expect(pe._colliders.length).toBeGreaterThan(0);
  });

  it('splits colliders into walls and furniture', () => {
    expect(pe._walls.every((c) => c.type === 'wall')).toBe(true);
    expect(pe._furniture.every((c) => c.type !== 'wall')).toBe(true);
    expect(pe._walls.length + pe._furniture.length).toBe(pe._colliders.length);
  });

  it('orders the walls-last collider list furniture-first', () => {
    expect(pe._collidersWallsLast.length).toBe(pe._colliders.length);
    expect(pe._collidersWallsLast.slice(0, pe._furniture.length)).toEqual(pe._furniture);
    expect(pe._collidersWallsLast.slice(pe._furniture.length)).toEqual(pe._walls);
  });

  it('builds a nav grid (colliders + bounds present)', () => {
    expect(pe._nav).toBeTruthy();
    expect(typeof pe._nav.findPath).toBe('function');
  });

  it('shrinks the walkable bounds by the body radius', () => {
    expect(pe._bounds.minX).toBeCloseTo(APT_BOUNDS.minX + BODY_RADIUS, 6);
    expect(pe._bounds.maxX).toBeCloseTo(APT_BOUNDS.maxX - BODY_RADIUS, 6);
    expect(pe._bounds.minZ).toBeCloseTo(APT_BOUNDS.minZ + BODY_RADIUS, 6);
    expect(pe._bounds.maxZ).toBeCloseTo(APT_BOUNDS.maxZ - BODY_RADIUS, 6);
  });

  it('starts upright at the origin with a neutral root', () => {
    expect(pe.root).toEqual({ x: 0, y: 0, z: 0, faceDeg: 0, pitchDeg: 0, rollDeg: 0 });
  });

  it('initialises the pose buffers from REST', () => {
    expect(pe.currentPose).toEqual(REST_POSE);
    expect(pe.currentPose).not.toBe(REST_POSE);
    expect(pe.targetPose).toEqual(REST_POSE);
  });

  it('pushes the initial rest pose + root to the rig', () => {
    expect(char.setCanonicalRotation).toHaveBeenCalled();
    expect(char.writes.get('LeftUpperArm')).toEqual(REST_POSE.LeftUpperArm);
    expect(char.object3D.position.x).toBe(0);
    expect(char.object3D.position.y).toBe(0);
    expect(char.object3D.position.z).toBe(0);
  });
});

describe('PoseEngine constructor — opts variants', () => {
  it('keeps a supplied surfaces array', () => {
    const surfaces = [{ name: 'table', kind: 'stand', topHeight: 0.75, x: 1, z: 1, faceDeg: 0 }];
    const pe = new PoseEngine(fakeCharacter(), LOCS, { surfaces });
    expect(pe.surfaces).toBe(surfaces);
  });

  it('ignores a non-array surfaces opt', () => {
    const pe = new PoseEngine(fakeCharacter(), LOCS, { surfaces: 'nope' });
    expect(pe.surfaces).toEqual([]);
  });

  it('uses custom colliders + bounds when provided', () => {
    const colliders = [
      { minX: 1, maxX: 1.2, minZ: -2, maxZ: 2, type: 'wall', name: 'w' },
      { minX: 3, maxX: 4, minZ: 3, maxZ: 4, type: 'furniture', name: 'box' },
    ];
    const bounds = { minX: -5, maxX: 5, minZ: -5, maxZ: 5 };
    const pe = new PoseEngine(fakeCharacter(), LOCS, { colliders, bounds });
    expect(pe._colliders).toBe(colliders);
    expect(pe._walls).toHaveLength(1);
    expect(pe._furniture).toHaveLength(1);
    expect(pe._nav).toBeTruthy();
    expect(pe._bounds.minX).toBeCloseTo(-5 + BODY_RADIUS, 6);
  });

  it('ignores a non-array colliders opt (falls back to apartment)', () => {
    const pe = new PoseEngine(fakeCharacter(), LOCS, { colliders: 'bad' });
    expect(pe._colliders).toBe(APT_COLLIDERS);
  });

  it('creates NO nav grid when colliders are empty', () => {
    const bounds = { minX: -5, maxX: 5, minZ: -5, maxZ: 5 };
    const pe = new PoseEngine(fakeCharacter(), LOCS, { colliders: [], bounds });
    expect(pe._colliders).toEqual([]);
    expect(pe._nav).toBeNull();
    // bounds still provided -> shrink path (not computeBounds)
    expect(pe._bounds.minX).toBeCloseTo(-5 + BODY_RADIUS, 6);
  });

  it('starts with all motion/overlay state cleared', () => {
    const pe = new PoseEngine(fakeCharacter(), LOCS);
    expect(pe._walking).toBe(false);
    expect(pe._seq).toBeNull();
    expect(pe._pendingMove).toBeNull();
    expect(pe._arrival).toBeNull();
    expect(pe._lookAt).toBeNull();
    expect(pe._posture).toBeNull();
    expect(pe._exitingFurniture).toBe(false);
    expect(pe._settling).toBe(false);
  });

  it('handles a null locations argument (defaults to {})', () => {
    const pe = new PoseEngine(fakeCharacter(), null, { colliders: [], bounds: { minX: -1, maxX: 1, minZ: -1, maxZ: 1 } });
    expect(pe.locations).toEqual({});
  });
});
