// =============================================================================
// PoseEngine — gap suite: furniture settles + posture grounding + the collision
// constraint (sweep/teleport), lookAt, state summary branches, serialize/restore,
// and targeted white-box robustness checks. Complements the construct/apply/
// posture/navmock suites. Real nav module; custom colliders via opts.
// =============================================================================
import { describe, it, expect, vi } from 'vitest';
import { PoseEngine } from '../../src/character/PoseEngine.js';
import { REST_POSE } from '../../src/character/rig.js';
import { fakeCharacter } from '../helpers/fakes.js';

const BOUNDS = { minX: -5, maxX: 5, minZ: -5, maxZ: 5 };
// A wall with a gap (z in [-0.5, 5]) and a sofa footprint around the couch seat.
const WALL = { type: 'wall', name: 'midWall', minX: -0.06, maxX: 0.06, minZ: -5, maxZ: -0.5 };
const SOFA = { type: 'furniture', name: 'sofa', minX: 1.7, maxX: 2.3, minZ: 1.7, maxZ: 2.3 };

const LOCATIONS = {
  center: { x: 0, z: 0, faceDeg: 0 },
  couch: { x: 2, z: 1.2, faceDeg: 180 }, // generic anchor NEAR the seat
  couchSeat: { x: 2, z: 2, faceDeg: 180, kind: 'sit', seatHeight: 0.42 },
  brokenSeat: { kind: 'sit', x: 4, z: -4 }, // sit-kind without seatHeight -> never a settle
  bed: { x: -2, z: 2, faceDeg: 90, kind: 'lie', lieHeight: 0.45 },
  desk: { x: 3, z: -3, faceDeg: 0 },
  ghostBed: { kind: 'lie' }, // no coords at all (exercises the x/z fallbacks)
};
const SURFACES = [
  { name: 'diningTable', kind: 'stand', topHeight: 0.78, x: 3, z: 3, faceDeg: 0 },
  { name: 'diningTableTop', kind: 'stand', topHeight: 0.8, x: 3, z: 3, faceDeg: 0 },
  { name: 'bedTop', kind: 'lie', topHeight: 0.45, x: -2, z: 2, faceDeg: 90 },
  { name: '', kind: 'stand', topHeight: 1, x: 0, z: 0 }, // unnameable -> skipped
];

const SIT_Y = 0.42 - 0.95 + 0.07; // seatHeight - STAND_HIP_Y + SIT_HIP_ABOVE_SEAT
const LIE_Y = 0.45 + 0.125; // lieHeight + LIE_RISE

function makeEngine(opts = {}) {
  const ch = fakeCharacter();
  const pe = new PoseEngine(ch, opts.locations ?? LOCATIONS, {
    colliders: opts.colliders ?? [WALL, SOFA],
    bounds: opts.bounds ?? BOUNDS,
    surfaces: opts.surfaces ?? SURFACES,
  });
  return { pe, ch };
}

/** Advance the engine `seconds` in fixed steps. */
function run(pe, seconds, step = 0.05) {
  for (let t = 0; t < seconds; t += step) pe.update(step);
}

describe('furniture settle (sit / lie) end-to-end', () => {
  it('walks to a seat anchor and grounds the pelvis on the seat', () => {
    const { pe } = makeEngine();
    pe.apply({ moveTo: { target: 'couchSeat' } });
    run(pe, 6);
    expect(pe.root.x).toBeCloseTo(2, 1);
    expect(pe.root.z).toBeCloseTo(2, 1);
    expect(pe.root.y).toBeCloseTo(SIT_Y, 2);
    expect(pe.root.pitchDeg).toBeCloseTo(0, 5);
    const sum = pe.getStateSummary();
    expect(sum.posture).toBe('sitting');
    expect(sum.postureName).toBe('sit');
    expect(sum.currentAction).toBe('sitting on couchSeat');
    expect(sum.seats).toEqual(['couchSeat', 'brokenSeat']);
    expect(sum.beds).toEqual(['bed', 'ghostBed']);
    expect(sum.surfaces.length).toBeGreaterThan(0);
  });

  it('redirects a generic target onto the sibling seat when the pose looks seated', () => {
    const { pe } = makeEngine();
    pe.apply({ moveTo: { target: 'couch' }, pose: { LeftUpLeg: [90, 0, 0], LeftLeg: [90, 0, 0] } });
    run(pe, 6);
    expect(pe.root.x).toBeCloseTo(2, 1); // couchSeat, not the generic "couch" spot
    expect(pe.root.z).toBeCloseTo(2, 1);
    expect(pe.root.y).toBeCloseTo(SIT_Y, 2);
  });

  it('an explicit root rides along but the ENGINE re-asserts the grounded height/tilt', () => {
    const { pe } = makeEngine();
    pe.apply({
      moveTo: { target: 'couchSeat' },
      root: { x: 3, y: 9, pitchDeg: 45, rollDeg: 45 },
    });
    run(pe, 6);
    expect(pe.root.x).toBeCloseTo(3, 1); // explicit x carried to arrival
    expect(pe.root.y).toBeCloseTo(SIT_Y, 2); // y/tilt re-grounded by the engine
    expect(pe.root.pitchDeg).toBeCloseTo(0, 4);
    expect(pe.root.rollDeg).toBeCloseTo(0, 4);
  });

  it('walks to a bed anchor and lies flat on the mattress', () => {
    const { pe } = makeEngine();
    pe.apply({ moveTo: { target: 'bed' } });
    run(pe, 6);
    expect(pe.root.y).toBeCloseTo(LIE_Y, 2);
    expect(pe.root.pitchDeg).toBeCloseTo(-90, 1);
    const sum = pe.getStateSummary();
    expect(sum.posture).toBe('lying');
    expect(sum.currentAction).toBe('lying on bed');
    expect(pe.serialize().posture).toBe('lying');
  });

  it('moveTo + root WITHOUT a settle defaults arrival pitch/roll to upright', () => {
    const { pe } = makeEngine();
    pe.apply({ moveTo: { x: 0.5, z: 1 }, root: { faceDeg: 33 } });
    run(pe, 4);
    expect(pe.root.faceDeg).toBeCloseTo(33, 0);
    expect(pe.root.pitchDeg).toBe(0);
    expect(pe.root.rollDeg).toBe(0);
  });
});

describe('posture grounding (floor + named surfaces)', () => {
  it.each([
    ['kneel', -0.305, 'kneeling', 'kneeling'],
    ['crouch', -0.425, 'crouching', 'crouching'],
    ['sitFloor', -0.37, 'sitting', 'sitting'], // no seat anchor near the origin
  ])('grounds %s in place on the floor', (posture, y, coarse, action) => {
    const { pe } = makeEngine();
    pe.apply({ posture, durationMs: 300 });
    run(pe, 1.5);
    expect(pe.root.y).toBeCloseTo(y, 3);
    const sum = pe.getStateSummary();
    expect(sum.posture).toBe(coarse);
    expect(sum.postureName).toBe(posture);
    expect(sum.currentAction).toBe(action);
  });

  it('lieBack in place keeps furniture soft while settling, then reports lying', () => {
    const { pe } = makeEngine();
    pe.apply({ posture: 'lieBack', durationMs: 300 });
    expect(pe._settling).toBe(true); // deliberate settle -> furniture non-solid
    run(pe, 1.5);
    expect(pe.root.pitchDeg).toBeCloseTo(-90, 1);
    expect(pe.root.y).toBeCloseTo(0.125, 3);
    expect(pe.getStateSummary().posture).toBe('lying');
    expect(pe.serialize().postureName).toBe('lieBack');
  });

  it('standing back up from a floor posture is an upright exit (not a settle)', () => {
    const { pe } = makeEngine();
    pe.apply({ posture: 'kneel', durationMs: 200 });
    run(pe, 1);
    pe.apply({ posture: 'stand', durationMs: 200 });
    expect(pe._settling).toBe(false);
    run(pe, 1);
    expect(pe.root.y).toBeCloseTo(0, 4);
    expect(pe.getStateSummary().posture).toBe('standing');
  });

  it('standOn a named surface walks there and grounds the feet on its top', () => {
    const { pe } = makeEngine();
    pe.apply({ posture: 'standOn', moveTo: { target: 'dining table' } });
    run(pe, 6);
    expect(pe.root.x).toBeCloseTo(3, 1);
    expect(pe.root.z).toBeCloseTo(3, 1);
    expect(pe.root.y).toBeCloseTo(0.78, 3); // the surface top
    const sum = pe.getStateSummary();
    expect(sum.posture).toBe('standing');
    expect(sum.postureName).toBe('standOn');
  });

  it('lieBack on a named lie surface grounds on its top', () => {
    const { pe } = makeEngine();
    pe.apply({ posture: 'lieBack', moveTo: { target: 'bed top' } });
    run(pe, 6);
    expect(pe.root.y).toBeCloseTo(LIE_Y, 2);
    expect(pe.root.pitchDeg).toBeCloseTo(-90, 1);
  });

  it('a floor posture with a moveTo grounds at that destination', () => {
    const { pe } = makeEngine();
    pe.apply({ posture: 'kneel', moveTo: { x: 1, z: -2, faceDeg: 45 } });
    run(pe, 6);
    expect(pe.root.x).toBeCloseTo(1, 1);
    expect(pe.root.z).toBeCloseTo(-2, 1);
    expect(pe.root.y).toBeCloseTo(-0.305, 3);
    expect(pe.root.faceDeg).toBeCloseTo(45, 0);
  });

  it('_resolveSurface: exact > containment(longest) > none; unnameable skipped', () => {
    const { pe } = makeEngine();
    expect(pe._resolveSurface('dining table').name).toBe('diningTable'); // exact
    expect(pe._resolveSurface('dining').name).toBe('diningTableTop'); // longest containment
    expect(pe._resolveSurface('quantum sofa')).toBeNull();
    expect(pe._resolveSurface('the')).toBeNull(); // normalizes to ''
    const bare = makeEngine({ surfaces: [] }).pe;
    expect(bare._resolveSurface('dining table')).toBeNull();
  });

  it('an unknown posture is ignored (no settle, no crash)', () => {
    const { pe } = makeEngine();
    const before = { ...pe.root };
    pe.apply({ posture: 'levitate', durationMs: 200 });
    run(pe, 0.5);
    expect(pe.root.y).toBeCloseTo(before.y, 5);
  });
});

describe('posture state machine: resting -> stand -> deferred walk', () => {
  it('seated on furniture, a moveTo stands up first, then walks out of the footprint', () => {
    const { pe } = makeEngine();
    pe.apply({ moveTo: { target: 'couchSeat' } });
    run(pe, 6);
    expect(pe.root.y).toBeCloseTo(SIT_Y, 2);

    pe.apply({ moveTo: { target: 'center' } });
    expect(pe._pendingMove).toBeTruthy(); // deferred until upright
    run(pe, 8);
    // Grid-cell snapping leaves the arrival within ~a cell of the goal.
    expect(Math.hypot(pe.root.x, pe.root.z)).toBeLessThan(0.15);
    expect(pe.root.y).toBeCloseTo(0, 3);
    expect(pe._exitingFurniture).toBe(false); // cleared once clear of the sofa
    expect(pe.getStateSummary().posture).toBe('standing');
  });

  it('rising in place (root y:0) inside a footprint flags exiting-furniture', () => {
    const { pe } = makeEngine();
    pe.apply({ moveTo: { target: 'couchSeat' } });
    run(pe, 6);
    pe.apply({ root: { y: 0 }, durationMs: 200 });
    expect(pe._exitingFurniture).toBe(true);
    run(pe, 1);
    expect(pe.root.y).toBeCloseTo(0, 3);
    // Still inside the sofa footprint; walking out clears the flag (non-walk path).
    pe.apply({ root: { x: 0, z: 0 }, durationMs: 400 });
    run(pe, 1.5);
    expect(pe._exitingFurniture).toBe(false);
    expect(pe.root.x).toBeLessThan(1.45); // actually escaped the footprint
  });

  it('an explicit root command returns the body upright and clears the posture memory', () => {
    const { pe } = makeEngine();
    pe.apply({ posture: 'lieBack', durationMs: 200 });
    run(pe, 1);
    expect(pe._posture).toBe('lieBack');
    // The protocol strips pitch/roll from emitted roots, so ANY explicit root
    // returns upright ("get up") and clears the named-posture memory.
    pe.apply({ root: { y: 0 }, durationMs: 200 });
    run(pe, 1);
    expect(pe._posture).toBeNull();
    expect(pe.root.pitchDeg).toBe(0);
    expect(pe.getStateSummary().posture).toBe('standing');
  });
});

describe('collision constraint: sweep vs teleport', () => {
  it('a fast root tween is SWEPT and cannot tunnel through a wall', () => {
    const { pe } = makeEngine();
    pe.restore({ root: { x: -1, z: -2 } });
    pe.apply({ root: { x: 1, z: -2 }, durationMs: 600 });
    run(pe, 1.2, 0.05);
    expect(pe.root.x).toBeLessThan(-0.2); // blocked at the wall face (with slide)
  });

  it('a single-frame jump is a TELEPORT: destination resolved, not swept', () => {
    const { pe } = makeEngine();
    pe.restore({ root: { x: -1, z: -2 } });
    pe.apply({ root: { x: 4, z: -2 }, durationMs: 100 });
    pe.update(0.2); // whole tween in one frame -> jump > sweep max
    run(pe, 0.3);
    expect(pe.root.x).toBeCloseTo(4, 1); // landed across the wall, clear spot
  });

  it('a teleport INTO a collider lands pushed out of it', () => {
    const { pe } = makeEngine();
    pe.restore({ root: { x: -4, z: 2 } });
    pe.apply({ root: { x: 2, z: 2 }, durationMs: 100 }); // sofa center
    pe.update(0.2);
    run(pe, 0.3);
    const inSofa =
      pe.root.x > SOFA.minX && pe.root.x < SOFA.maxX && pe.root.z > SOFA.minZ && pe.root.z < SOFA.maxZ;
    expect(inSofa).toBe(false);
  });
});

describe('walking specifics', () => {
  it('an unknown target with no coords steps forward in the current heading', () => {
    const { pe } = makeEngine();
    pe.apply({ moveTo: { target: 'narnia', faceDeg: 90 } });
    expect(pe._walkTarget.faceDeg).toBe(90);
    run(pe, 4);
    expect(pe.root.z).toBeCloseTo(2.5, 0); // FORWARD_STEP along +Z (was facing 0)
    expect(pe.getStateSummary().currentAction).toBe('standing at rest'); // arrived + neutral
  });

  it('already at the destination: skips the walk and just turns', () => {
    const { pe } = makeEngine({ colliders: [] }); // no nav -> exact straight path
    pe.apply({ moveTo: { x: 0, z: 0, faceDeg: 120 } });
    expect(pe._walking).toBe(false); // never started
    run(pe, 1);
    expect(pe.root.faceDeg).toBeCloseTo(120, 0);
  });

  it('reports "walking to <place>" mid-walk and "walking" for coordinate moves', () => {
    const { pe } = makeEngine();
    pe.apply({ moveTo: { target: 'desk' } });
    run(pe, 0.3);
    let sum = pe.getStateSummary();
    expect(sum.posture).toBe('walking');
    expect(sum.currentAction).toBe('walking to desk');

    const { pe: pe2 } = makeEngine();
    pe2.apply({ moveTo: { x: 3, z: 0 } });
    run(pe2, 0.3);
    sum = pe2.getStateSummary();
    expect(sum.currentAction).toBe('walking');
  });

  it('the watchdog stops a wedged walk gracefully (no settle, standing)', () => {
    const { pe } = makeEngine();
    pe.apply({ moveTo: { target: 'couchSeat' } }); // would normally settle into a sit
    expect(pe._walking).toBe(true);
    pe._walkMaxMs = 1; // force the budget to lapse immediately
    pe.update(0.05);
    expect(pe._walking).toBe(false);
    expect(pe._posture).toBeNull(); // settle skipped
    run(pe, 1);
    expect(pe.root.y).toBeCloseTo(0, 4); // never seated
    expect(pe.getStateSummary().posture).toBe('standing');
  });

  it('walking out of furniture resolves against walls only until clear', () => {
    const { pe } = makeEngine();
    pe.apply({ moveTo: { target: 'couchSeat' } });
    run(pe, 6);
    pe.apply({ moveTo: { x: 0, z: 0 } });
    run(pe, 0.8); // stand-up
    // Now walking, starting inside the sofa footprint.
    let sawExiting = false;
    for (let i = 0; i < 100; i++) {
      pe.update(0.05);
      if (pe._walking && pe._exitingFurniture) sawExiting = true;
    }
    expect(sawExiting).toBe(true);
    expect(pe._exitingFurniture).toBe(false);
    expect(Math.hypot(pe.root.x, pe.root.z)).toBeLessThan(0.3);
    // Regression: arriving at bare coordinates (no faceDeg) must PIN the root
    // there — the stale stand-up tween target must not yank the body back.
    run(pe, 1);
    expect(Math.hypot(pe.root.x, pe.root.z)).toBeLessThan(0.3);
  });

  it('belt-and-braces: _beginMove normalizes a sunken or raised root', () => {
    const { pe } = makeEngine();
    pe.root.y = -0.05; // sunken but not "seated"
    pe._beginMove({ x: 1, z: 1 }, null);
    expect(pe.root.y).toBe(0);
    const { pe: pe2 } = makeEngine();
    pe2.root.y = 0.5; // raised (defensive: callers gate this earlier)
    pe2._beginMove({ x: 1, z: 1 }, null);
    expect(pe2.root.y).toBe(0);
  });
});

describe('lookAt', () => {
  it('aims head + neck toward an offset target (clamped yaw)', () => {
    const { pe, ch } = makeEngine();
    pe.apply({ lookAt: [4, 1.6, 0] }); // 90deg to the right -> clamped to 70 total
    run(pe, 1.5);
    const head = ch.writes.get('Head');
    const neck = ch.writes.get('Neck');
    expect(head[1]).toBeGreaterThan(5); // yawed toward the target
    expect(neck[1]).toBeGreaterThan(5);
  });

  it('clamps pitch for a target directly overhead', () => {
    const { pe, ch } = makeEngine();
    pe.apply({ lookAt: [0, 99, 0] });
    run(pe, 1.5);
    const head = ch.writes.get('Head');
    expect(head[0]).toBeLessThan(-5); // pitched up (negative X)
    expect(Math.abs(head[0])).toBeLessThanOrEqual(46); // <= LOOK_PITCH_MAX (split across 2 joints + eased)
  });

  it('a lookAt at the head position itself is ignored (degenerate direction)', () => {
    const { pe, ch } = makeEngine();
    pe.apply({ lookAt: [0, 1.6, 0] }); // exactly the head point at the origin
    run(pe, 1.5);
    // Only the (tiny, <1deg) idle-life overlay may move the head — no aim.
    const head = ch.writes.get('Head');
    expect(Math.abs(head[0] - REST_POSE.Head[0])).toBeLessThan(2);
    expect(Math.abs(head[1] - REST_POSE.Head[1])).toBeLessThan(2);
  });
});

describe('target resolution (fuzzy matching)', () => {
  const locations = {
    the: { x: 9, z: 9 }, // normalizes to '' -> unmatchable
    redCouch: { x: 1, z: 1 },
    redCouchArea: { x: 2, z: 2 },
    couchRed: { x: 3, z: 3 },
  };

  it('resolves exact > containment(longest) > word overlap > null', () => {
    const { pe } = makeEngine({ locations });
    expect(pe._resolveTarget('red couch')).toBe(locations.redCouch);
    expect(pe._resolveTarget('big red couch area please')).toBe(locations.redCouchArea);
    expect(pe._resolveTarget('red around couch')).toBe(locations.redCouch); // overlap=2 wins
    expect(pe._resolveTarget('banana')).toBeNull();
    expect(pe._resolveTarget('!!!')).toBeNull(); // normalizes to ''
  });

  it('returns null with no locations at all', () => {
    const { pe } = makeEngine({ locations: {} });
    expect(pe._resolveTarget('couch')).toBeNull();
  });

  it('_sitAnchorFor skips broken/unnameable anchors and matches fuzzily', () => {
    const { pe } = makeEngine({
      locations: {
        the: { kind: 'sit', seatHeight: 0.4, x: 0, z: 0 }, // key normalizes to ''
        brokenSeat: { kind: 'sit' },
        couchSeat: { x: 2, z: 2, kind: 'sit', seatHeight: 0.42 },
        couch: { x: 2, z: 1 },
      },
    });
    expect(pe._sitAnchorFor('couch')).toBe(pe.locations.couchSeat);
    expect(pe._sitAnchorFor('the')).toBeNull(); // want normalizes to ''
    expect(pe._sitAnchorFor('banana')).toBeNull();
  });
});

describe('serialize / restore', () => {
  it('round-trips a lying state into a fresh engine', () => {
    const { pe } = makeEngine();
    pe.apply({ moveTo: { target: 'bed' } });
    run(pe, 6);
    const snap = pe.serialize();
    expect(snap.posture).toBe('lying');
    expect(snap.postureName).toBe('lieBack');

    const { pe: pe2 } = makeEngine();
    expect(pe2.restore(snap)).toBe(true);
    expect(pe2.root.y).toBeCloseTo(snap.root.y, 5);
    expect(pe2.root.pitchDeg).toBeCloseTo(-90, 0);
    expect(pe2._posture).toBe('lieBack');
    expect(pe2._settling).toBe(false);
    expect(pe2._exitingFurniture).toBe(false); // resting -> furniture stays soft
    expect(pe2.getStateSummary().posture).toBe('lying');
  });

  it('serialize labels a seated root "sitting"', () => {
    const { pe } = makeEngine();
    pe.apply({ root: { y: -0.3 }, durationMs: 100 });
    run(pe, 0.5);
    expect(pe.serialize().posture).toBe('sitting');
    const sum = pe.getStateSummary();
    expect(sum.posture).toBe('sitting');
    expect(sum.currentAction).toBe('sitting'); // no seat anchor nearby
  });

  it('a restored standing pose overlapping furniture eases out (exiting flag)', () => {
    const { pe } = makeEngine();
    expect(pe.restore({ root: { x: 2, z: 2, y: 0 } })).toBe(true); // inside the sofa, upright
    expect(pe._exitingFurniture).toBe(true);
  });

  it('restore rejects junk without changing anything', () => {
    const { pe } = makeEngine();
    expect(pe.restore(null)).toBe(false);
    expect(pe.restore('nope')).toBe(false);
    expect(pe.restore(42)).toBe(false);
  });

  it('restore filters unknown joints, bad triples, and junk pose blobs', () => {
    const { pe } = makeEngine();
    expect(
      pe.restore({
        pose: { Bogus: [1, 2, 3], Head: [10, 0, 0], Spine: [NaN, 0, 0], LeftHand: 'junk' },
        root: { x: 1 },
      })
    ).toBe(true);
    expect(pe.currentPose.Head).toEqual([10, 0, 0]);
    expect(pe.currentPose.Spine).toEqual(REST_POSE.Spine); // NaN triple ignored
    expect(pe.currentPose.Bogus).toBeUndefined();
    expect(pe.root.x).toBe(1);
    expect(pe.root.y).toBe(0); // missing -> grounded default
  });

  it('restore tolerates a pose that is not an object and a missing root', () => {
    const { pe } = makeEngine();
    expect(pe.restore({ pose: 'garbage' })).toBe(true);
    expect(pe.restore({})).toBe(true);
    expect(pe.root.pitchDeg).toBe(0);
  });

  it('restore validates postureName against the known postures', () => {
    const { pe } = makeEngine();
    pe.restore({ postureName: 'kneel' });
    expect(pe._posture).toBe('kneel');
    pe.restore({ postureName: 'flying' });
    expect(pe._posture).toBeNull();
  });

  it('restore never throws, even on a poisoned state object', () => {
    const { pe } = makeEngine();
    const poisoned = {};
    Object.defineProperty(poisoned, 'pose', {
      get() {
        throw new Error('boom');
      },
    });
    expect(pe.restore(poisoned)).toBe(false);
  });

  it('a non-rest restore reports a plain "standing" action (no stale verb)', () => {
    const { pe } = makeEngine();
    pe.restore({ pose: { Head: [40, 0, 0] } });
    const sum = pe.getStateSummary();
    expect(sum.atRest).toBe(false);
    expect(sum.currentAction).toBe('standing');
    expect(sum.pose.Head).toEqual([40, 0, 0]);
  });
});

describe('robustness (white-box guards)', () => {
  it('update guards NaN / negative dt', () => {
    const { pe } = makeEngine();
    expect(() => {
      pe.update(NaN);
      pe.update(-5);
      pe.update(0);
    }).not.toThrow();
  });

  it('works with a character exposing no interface at all', () => {
    const pe = new PoseEngine({}, {});
    expect(() => {
      pe.apply({ pose: { Head: [10, 0, 0] } });
      pe.update(0.05);
    }).not.toThrow();
  });

  it('works with a character without hasJoint (writes every joint)', () => {
    const writes = [];
    const ch = {
      object3D: fakeCharacter().object3D,
      setCanonicalRotation: (n) => writes.push(n),
    };
    const pe = new PoseEngine(ch, {});
    pe.update(0.05);
    expect(writes.length).toBeGreaterThan(40);
  });

  it('skips joints the body reports missing', () => {
    const ch = fakeCharacter({ has: (n) => n !== 'Head' });
    const pe = new PoseEngine(ch, {});
    pe.update(0.05);
    expect(ch.writes.has('Head')).toBe(false);
    expect(ch.writes.has('Spine')).toBe(true);
  });

  it('sequence segment guards: no sequence / out-of-range frame', () => {
    const { pe } = makeEngine();
    expect(() => pe._enterSeqSegment(0, true)).not.toThrow(); // _seq is null
    pe._seq = { frames: [], duration: 100, loop: false, index: -1, loopsDone: 0 };
    expect(() => pe._enterSeqSegment(0, true)).not.toThrow(); // no frame
    pe._seq = null;
  });

  it('pose tween self-heals missing current/start entries', () => {
    const { pe } = makeEngine();
    pe.apply({ pose: { Head: [30, 0, 0], Spine: [10, 0, 0] }, durationMs: 400 });
    delete pe.currentPose.Spine; // recreated as [0,0,0]
    delete pe._startPose.Head; // falls back to the target
    run(pe, 0.2);
    expect(pe.currentPose.Spine).toBeTruthy();
    expect(Number.isFinite(pe.currentPose.Head[0])).toBe(true);
    run(pe, 0.5);
    expect(pe.currentPose.Head[0]).toBeCloseTo(30, 5);
  });

  it('compose self-heals a wiped output pose buffer', () => {
    const { pe } = makeEngine();
    pe._outPose = {};
    expect(() => pe.update(0.05)).not.toThrow();
    expect(Object.keys(pe._outPose).length).toBeGreaterThan(40);
  });

  it('overlays skip joints absent from the pose buffers', () => {
    const { pe, ch } = makeEngine();
    pe.apply({ lookAt: [3, 1.6, 3] });
    pe.apply({ moveTo: { x: 2.5, z: 0 } }); // start a walk so walk overlays run
    delete pe.currentPose.Neck;
    delete pe._outPose.Neck;
    delete pe.currentPose.LeftUpLeg;
    delete pe._outPose.LeftUpLeg;
    delete pe.currentPose.LeftLeg;
    delete pe._outPose.LeftLeg;
    expect(() => run(pe, 0.5)).not.toThrow();
    expect(ch.writes.has('Head')).toBe(true);
  });

  it('summary skips non-rig joints that leaked into the pose', () => {
    const { pe } = makeEngine();
    pe.currentPose.Bogus = [99, 0, 0];
    const sum = pe.getStateSummary();
    expect(sum.pose.Bogus).toBeUndefined();
  });

  it('apply never throws, even for a poisoned action object', () => {
    const { pe } = makeEngine();
    const poisoned = {};
    Object.defineProperty(poisoned, 'sequence', {
      get() {
        throw new Error('boom');
      },
    });
    const out = pe.apply(poisoned);
    expect(out.durationMs).toBeGreaterThan(0);
  });
});
