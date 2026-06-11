// =============================================================================
// PoseEngine.gaps2.test.js — fine-grained parameter-fallback and defensive-state
// probes that the behavioral suites can't reach through apply()/update() alone:
// settle-shape fallbacks in _beginMove/_arrive, planner edge returns, timing
// guards, and serialize/summary leftovers.
// =============================================================================
import { describe, it, expect } from 'vitest';
import { PoseEngine } from '../../src/character/PoseEngine.js';
import { fakeCharacter } from '../helpers/fakes.js';

const LOCS = { center: { x: 0, z: 0, faceDeg: 0 } };
const open = (locations = LOCS, opts = {}) =>
  new PoseEngine(fakeCharacter(), locations, { colliders: [], surfaces: [], ...opts });

describe('fuzzy-match longest-wins comparisons (second candidate shorter)', () => {
  it('_resolveSurface keeps the longer match when a shorter one follows', () => {
    const pe = open(LOCS, {
      surfaces: [
        { name: 'tableTop', kind: 'stand', topHeight: 0.7, x: 0, z: 0 },
        { name: 'table', kind: 'stand', topHeight: 0.7, x: 1, z: 1 },
      ],
    });
    expect(pe._resolveSurface('the big table top arena').name).toBe('tableTop');
  });

  it('_sitAnchorFor keeps the longer match when a shorter one follows', () => {
    const pe = open({
      bigCouchSeat: { x: 1, z: 1, kind: 'sit', seatHeight: 0.5 },
      couch: { x: 2, z: 2, kind: 'sit', seatHeight: 0.4 },
    });
    expect(pe._sitAnchorFor('big couch seat')).toBe(pe.locations.bigCouchSeat);
  });

  it('_resolveTarget keeps the longer containment match when a shorter one follows', () => {
    const pe = open({
      couchSeatDeluxe: { x: 1, z: 1 },
      couchSeat: { x: 2, z: 2 },
    });
    expect(pe._resolveTarget('big couch seat deluxe area')).toBe(pe.locations.couchSeatDeluxe);
  });
});

describe('_applyPostureInPlace / _beginMove settle-shape fallbacks', () => {
  it('keeps the current facing when an in-place settle has no faceDeg', () => {
    const pe = open();
    pe.root.faceDeg = 57;
    pe._applyPostureInPlace(
      { root: { y: -0.3, pitchDeg: 0, rollDeg: 0 }, pose: {}, posture: 'sitFloor' },
      200,
      {},
      false
    );
    expect(pe._targetRoot.faceDeg).toBe(57);
  });

  it('defaults the approach distance and facing when the settle omits them', () => {
    const pe = open();
    pe.root.faceDeg = 33;
    pe._beginMove({}, { root: { x: 1.0, z: 1.0 }, pose: {} }); // no approach / faceDeg
    const t = pe._walkTarget;
    expect(t.faceDeg).toBe(33);
    const fr = (33 * Math.PI) / 180;
    expect(t.x).toBeCloseTo(1 + Math.sin(fr) * 0.55, 5); // APPROACH_DIST default
    expect(t.z).toBeCloseTo(1 + Math.cos(fr) * 0.55, 5);
  });

  it('keeps walkIndex at 0 when the planned path starts away from the body', () => {
    const pe = open();
    pe._nav = { findPath: () => ({ points: [{ x: 2, z: 2 }, { x: 3, z: 3 }], reached: true }) };
    pe._beginMove({ x: 3, z: 3 }, null);
    expect(pe._walkIndex).toBe(0);
  });
});

describe('_resolveMoveDest argument fallbacks', () => {
  it('treats a missing moveTo as a bare forward step', () => {
    const pe = open();
    const dest = pe._resolveMoveDest(undefined);
    expect(dest.z).toBeCloseTo(2.5, 5); // FORWARD_STEP along +Z at faceDeg 0
  });

  it.each([
    ['x only', { x: 2 }, 2, 0],
    ['z only', { z: -1.5 }, 0, -1.5],
  ])('fills the missing coordinate from the current root (%s)', (_l, mv, x, z) => {
    const pe = open();
    const dest = pe._resolveMoveDest(mv);
    expect(dest.x).toBe(x);
    expect(dest.z).toBe(z);
  });
});

describe('_planPathTo edge returns', () => {
  it('wraps a single-point nav result into [start, point]', () => {
    const pe = open();
    pe._nav = { findPath: () => ({ points: [{ x: 2, z: 2 }], reached: true }) };
    expect(pe._planPathTo(2, 2)).toEqual([{ x: 0, z: 0 }, { x: 2, z: 2 }]);
  });

  it('falls back to a clamped straight segment when the nav yields nothing', () => {
    const pe = open();
    pe._nav = { findPath: () => null };
    const path = pe._planPathTo(99, 99);
    expect(path).toHaveLength(2);
    expect(path[1].x).toBeLessThanOrEqual(pe._bounds.maxX);
  });

  it('falls back when the nav result has an empty points array', () => {
    const pe = open();
    pe._nav = { findPath: () => ({ points: [] }) };
    expect(pe._planPathTo(1, 1)).toHaveLength(2);
  });
});

describe('timing guards (forced-state probes)', () => {
  it('_enterSeqSegment(0, fromCurrent=false) treats the missing previous frame as t=0', () => {
    const pe = open();
    pe.apply({
      durationMs: 1000,
      sequence: { frames: [{ t: 0.5, pose: { Head: [10, 0, 0] } }, { t: 1, pose: { Head: [0, 0, 0] } }] },
    });
    pe._enterSeqSegment(0, false); // frames[-1]?.t ?? 0
    expect(pe._poseDuration).toBeCloseTo(500, 5);
  });

  it('a zero pose duration with forced negative elapsed snaps to the target', () => {
    const pe = open();
    pe.targetPose.Head = [40, 0, 0];
    pe._startPose.Head = [0, 0, 0];
    pe._poseDuration = 0;
    pe._poseElapsed = -1;
    pe.update(0.05);
    expect(pe.currentPose.Head[0]).toBeCloseTo(40, 5);
  });

  it('a zero root duration with forced negative elapsed snaps to the target', () => {
    const pe = open();
    pe._targetRoot = { ...pe.root, x: 1.25 };
    pe._startRoot = { ...pe.root };
    pe._rootDuration = 0;
    pe._rootElapsed = -1;
    pe.update(0.05);
    expect(pe.root.x).toBeCloseTo(1.25, 5);
  });
});

describe('walk arrival without a walk target (defensive probes)', () => {
  it('arrives facing-less when _walkTarget is gone (done path)', () => {
    const pe = open();
    pe._walking = true;
    pe._walkPath = [{ x: 0, z: 0 }];
    pe._walkIndex = 1;
    pe._walkTarget = null;
    pe._walkMaxMs = 99999;
    pe.update(0.05);
    expect(pe._walking).toBe(false);
  });

  it('stops facing-less when the watchdog fires with no target (stuck path)', () => {
    const pe = open();
    pe._walking = true;
    pe._walkPath = [{ x: 0, z: 0 }, { x: 5, z: 5 }];
    pe._walkIndex = 0;
    pe._walkTarget = null;
    pe._walkMaxMs = 0;
    pe.update(0.05);
    expect(pe._walking).toBe(false);
  });
});

describe('_arrive arrival-shape probes', () => {
  it('applies a pose-only arrival (no root) with the default turn duration', () => {
    const pe = open();
    pe._arrival = { pose: { Head: [12, 0, 0] } }; // no root, no duration
    pe._arrive(undefined);
    expect(pe._poseDuration).toBe(350); // ARRIVE_TURN_MS
    expect(pe._rootDuration).toBe(350);
    expect(pe.targetPose.Head).toEqual([12, 0, 0]);
    // faceDeg fell through r.faceDeg -> tf -> current root.
    expect(pe._targetRoot.faceDeg).toBe(pe.root.faceDeg);
    expect(pe._targetRoot.pitchDeg).toBe(0);
    expect(pe._targetRoot.rollDeg).toBe(0);
  });

  it('uses the desired arrival facing when the root omits one', () => {
    const pe = open();
    pe._arrival = { root: { x: 0.2 } };
    pe._arrive(77);
    expect(pe._targetRoot.x).toBe(0.2);
    expect(pe._targetRoot.faceDeg).toBe(77);
  });

  it('does nothing when there is no arrival and no facing', () => {
    const pe = open();
    const before = { ...pe._targetRoot };
    pe._arrive(undefined);
    expect(pe._targetRoot).toEqual(before);
  });
});

describe('summary + serialize leftovers', () => {
  it('skips null location entries when collecting seats/beds', () => {
    const pe = open({
      ghost: null,
      seat: { x: 0, z: 0, kind: 'sit', seatHeight: 0.4 },
      bunk: { x: 1, z: 1, kind: 'lie', lieHeight: 0.5 },
    });
    const sum = pe.getStateSummary();
    expect(sum.seats).toEqual(['seat']);
    expect(sum.beds).toEqual(['bunk']);
  });

  it('serialize labels a plain upright body "standing"', () => {
    const pe = open();
    const snap = pe.serialize();
    expect(snap.posture).toBe('standing');
    expect(snap.pose).toEqual({});
    expect(snap.root.y).toBe(0);
  });
});
