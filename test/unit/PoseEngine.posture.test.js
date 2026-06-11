// =============================================================================
// PoseEngine.posture.test.js — posture grounding, furniture settle, the fuzzy
// seat hardening, in-place application + the sit/lie -> stand -> walk machine.
// =============================================================================
import { describe, it, expect } from 'vitest';
import { PoseEngine } from '../../src/character/PoseEngine.js';
import { fakeCharacter } from '../helpers/fakes.js';

const BIG = { minX: -50, maxX: 50, minZ: -50, maxZ: 50 };
function mk(locations = {}, opts = {}) {
  return new PoseEngine(fakeCharacter(), locations, { colliders: [], bounds: BIG, ...opts });
}
function pump(pe, n, dt = 0.05) {
  for (let i = 0; i < n; i++) pe.update(dt);
}

describe('posture grounding — every posture applied in place (on the floor)', () => {
  // [posture, expected root.y, pitch, roll, coarse posture]
  it.each([
    ['stand', 0, 0, 0, 'standing'],
    ['standOn', 0, 0, 0, 'standing'],
    ['sit', 0.07 - 0.95, 0, 0, 'sitting'],
    ['sitFloor', -0.37, 0, 0, 'sitting'],
    ['kneel', -0.305, 0, 0, 'kneeling'],
    ['crouch', -0.425, 0, 0, 'crouching'],
    ['lieBack', 0.125, -90, 0, 'lying'],
    ['lieFront', 0.115, 90, 0, 'lying'],
    ['lieSide', 0.305, 0, -90, 'lying'],
  ])('%s grounds to y=%d (pitch=%d, roll=%d) -> %s', (posture, y, pitch, roll, coarse) => {
    const pe = mk();
    pe.apply({ posture });
    pump(pe, 40);
    expect(pe.root.y).toBeCloseTo(y, 3);
    expect(pe.root.pitchDeg).toBeCloseTo(pitch, 3);
    expect(pe.root.rollDeg).toBeCloseTo(roll, 3);
    const s = pe.getStateSummary();
    expect(s.posture).toBe(coarse);
    expect(s.postureName).toBe(posture);
  });

  it('lays the canonical limb overlay for sitFloor (legs flexed)', () => {
    const pe = mk();
    pe.apply({ posture: 'sitFloor' });
    pump(pe, 40);
    expect(pe.currentPose.LeftUpLeg[0]).toBeCloseTo(118, 0);
  });

  it('merges brain extras on top of the posture pose (in place)', () => {
    const pe = mk();
    pe.apply({ posture: 'sit', pose: { Head: [15, 0, 0] } });
    pump(pe, 40);
    expect(pe.currentPose.LeftUpLeg[0]).toBeCloseTo(90, 0); // SIT_POSE
    expect(pe.currentPose.Head[0]).toBeCloseTo(15, 0); // brain extra
  });
});

describe('posture grounding — onto a named SURFACE (standOn a table)', () => {
  it('walks up to the surface then grounds feet on its top', () => {
    const surfaces = [{ name: 'table', kind: 'stand', topHeight: 0.75, x: 2, z: 0, faceDeg: 0 }];
    const pe = mk({}, { surfaces });
    pe.apply({ posture: 'standOn', moveTo: { target: 'table' } });
    pump(pe, 250);
    expect(pe.root.x).toBeCloseTo(2, 1);
    expect(pe.root.z).toBeCloseTo(0, 1);
    expect(pe.root.y).toBeCloseTo(0.75, 2);
    expect(pe._isElevatedRoot()).toBe(true);
    const s = pe.getStateSummary();
    expect(s.posture).toBe('standing');
    expect(s.postureName).toBe('standOn');
  });

  it('keeps the current facing when the surface has no faceDeg', () => {
    const surfaces = [{ name: 'shelf', kind: 'stand', topHeight: 0.5, x: 1, z: 1 }];
    const pe = mk({}, { surfaces });
    pe.apply({ posture: 'standOn', moveTo: { target: 'shelf' } });
    pump(pe, 250);
    expect(pe.root.y).toBeCloseTo(0.5, 2);
  });
});

describe('posture grounding — on the floor at a named place / coords', () => {
  it('walks to the place then grounds the posture (kneel at kitchen)', () => {
    const pe = mk({ kitchen: { x: 3, z: 0, faceDeg: 90 } });
    pe.apply({ posture: 'kneel', moveTo: { target: 'kitchen' } });
    pump(pe, 250);
    expect(pe.root.x).toBeCloseTo(3, 1);
    expect(pe.root.y).toBeCloseTo(-0.305, 2);
    expect(pe.root.faceDeg).toBeCloseTo(90, 0);
    expect(pe.getStateSummary().postureName).toBe('kneel');
  });

  it('uses moveTo.faceDeg over a place without its own facing', () => {
    const pe = mk({ corner: { x: 2, z: 2 } });
    pe.apply({ posture: 'crouch', moveTo: { target: 'corner', faceDeg: 30 } });
    pump(pe, 250);
    expect(pe.root.faceDeg).toBeCloseTo(30, 0);
    expect(pe.root.y).toBeCloseTo(-0.425, 2);
  });
});

describe('furniture settle — sit / lie onto an anchor', () => {
  it('sits onto a sit anchor (pelvis drops onto the seat)', () => {
    const pe = mk({ chair: { x: 2, z: 0, faceDeg: 0, kind: 'sit', seatHeight: 0.45 } });
    pe.apply({ moveTo: { target: 'chair' } });
    pump(pe, 250);
    expect(pe.root.x).toBeCloseTo(2, 1);
    expect(pe.root.y).toBeCloseTo(0.45 - 0.95 + 0.07, 2);
    expect(pe._isSeatedRoot()).toBe(true);
    const s = pe.getStateSummary();
    expect(s.posture).toBe('sitting');
    expect(s.postureName).toBe('sit');
  });

  it('lies onto a lie anchor (body laid flat on the mattress)', () => {
    const pe = mk({ bed: { x: -2, z: 0, faceDeg: 0, kind: 'lie', lieHeight: 0.4 } });
    pe.apply({ moveTo: { target: 'bed' } });
    pump(pe, 250);
    expect(pe.root.x).toBeCloseTo(-2, 1);
    expect(pe.root.y).toBeCloseTo(0.4 + 0.125, 2);
    expect(pe.root.pitchDeg).toBeCloseTo(-90, 0);
    const s = pe.getStateSummary();
    expect(s.posture).toBe('lying');
    expect(s.postureName).toBe('lieBack');
  });
});

describe('fuzzy-seat hardening', () => {
  const locations = {
    couch: { x: 1, z: 1, faceDeg: 0 }, // generic spot (no kind)
    couchSeat: { x: 1, z: 1, faceDeg: 0, kind: 'sit', seatHeight: 0.45 },
  };

  it('redirects a generic seat name + seated pose onto the sibling sit anchor', () => {
    const pe = mk(locations);
    pe.apply({ moveTo: { target: 'couch' }, pose: { LeftUpLeg: [90, 0, 0], RightUpLeg: [90, 0, 0] } });
    pump(pe, 250);
    expect(pe.root.y).toBeCloseTo(0.45 - 0.95 + 0.07, 2); // landed ON the seat
    expect(pe._posture).toBe('sit');
  });

  it('does NOT redirect when the pose is not seated (plain walk to the spot)', () => {
    const pe = mk(locations);
    pe.apply({ moveTo: { target: 'couch' }, pose: { Head: [10, 0, 0] } });
    pump(pe, 250);
    expect(pe.root.y).toBeCloseTo(0, 2); // stayed standing on the floor
    expect(pe._posture).toBeNull();
  });

  it('detects a seated pose from the RIGHT thigh alone', () => {
    const pe = mk(locations);
    // Only RightUpLeg seated -> exercises the second loop iteration in poseLooksSeated.
    pe.apply({ moveTo: { target: 'couch' }, pose: { RightUpLeg: [90, 0, 0] } });
    pump(pe, 250);
    expect(pe.root.y).toBeCloseTo(0.45 - 0.95 + 0.07, 2);
  });

  it('does not treat a barely-flexed thigh as seated', () => {
    const pe = mk(locations);
    pe.apply({ moveTo: { target: 'couch' }, pose: { LeftUpLeg: [10, 0, 0] } });
    pump(pe, 250);
    expect(pe.root.y).toBeCloseTo(0, 2);
  });

  it('seated pose but no sibling sit anchor -> stays a plain walk', () => {
    const pe = mk({ couch: { x: 1, z: 1, faceDeg: 0 } }); // no couchSeat
    pe.apply({ moveTo: { target: 'couch' }, pose: { LeftUpLeg: [90, 0, 0] } });
    pump(pe, 250);
    expect(pe.root.y).toBeCloseTo(0, 2);
    expect(pe._posture).toBeNull();
  });
});

describe('settle resolvers — defensive direct calls', () => {
  it('_postureSettle returns null for an unknown posture', () => {
    const pe = mk();
    expect(pe._postureSettle('floating', null)).toBeNull();
  });

  it('_furnitureSettle returns null for missing / target-less / unmatched moveTo', () => {
    const pe = mk({ plain: { x: 1, z: 1 } });
    expect(pe._furnitureSettle(null)).toBeNull();
    expect(pe._furnitureSettle({})).toBeNull();
    expect(pe._furnitureSettle({ x: 1, z: 1 })).toBeNull(); // no target
    expect(pe._furnitureSettle({ target: 'nowhere-xyz' })).toBeNull(); // unmatched
    expect(pe._furnitureSettle({ target: 'plain' })).toBeNull(); // matched but not a seat/bed
  });
});

describe('apply-in-place collision flags (becoming upright vs settling low)', () => {
  it('settling into a low posture marks _settling true', () => {
    const pe = mk();
    pe.apply({ posture: 'sitFloor' });
    expect(pe._settling).toBe(true);
  });

  it('becoming upright in place (stand) does not mark _settling', () => {
    const pe = mk();
    pe.apply({ posture: 'stand' });
    expect(pe._settling).toBe(false);
  });
});

describe('posture state-machine — rising / exiting real furniture', () => {
  it('rising IN PLACE inside a furniture footprint sets _exitingFurniture', () => {
    const pe = new PoseEngine(fakeCharacter(), {}); // real apartment colliders
    pe.restore({ pose: {}, root: { x: -0.55, z: 2.4, y: -0.4 }, posture: 'sitting' });
    expect(pe._isSeatedRoot()).toBe(true);
    pe.apply({ root: { y: 0 } }); // rise upright, keeping x/z inside the sofa
    expect(pe._exitingFurniture).toBe(true);
  });

  it('standing up in place via a posture inside furniture also exits it', () => {
    const pe = new PoseEngine(fakeCharacter(), {});
    pe.restore({ pose: {}, root: { x: -0.55, z: 2.4, y: -0.4 }, posture: 'sitting' });
    pe.apply({ posture: 'stand' });
    expect(pe._exitingFurniture).toBe(true);
  });
});

describe('posture state-machine — deferred move (sit -> stand -> walk)', () => {
  it('defers a move requested while seated, stands up, then walks', () => {
    const pe = mk({ far: { x: 8, z: 0, faceDeg: 0 } });
    pe.apply({ posture: 'sit' });
    pump(pe, 40);
    expect(pe._isSeatedRoot()).toBe(true);

    pe.apply({ moveTo: { target: 'far' } });
    expect(pe._pendingMove).toBeTruthy();
    expect(pe._walking).toBe(false); // standing up first

    pump(pe, 20); // finish the ~500ms stand-up, then the deferred walk begins
    expect(pe._pendingMove).toBeNull();
    expect(pe._walking).toBe(true);

    pump(pe, 320);
    expect(pe.root.x).toBeCloseTo(8, 0);
    expect(pe.root.y).toBeCloseTo(0, 2); // ended upright on the floor
  });

  it('defers a move requested while lying, then walks', () => {
    const pe = mk({ bed: { x: 0, z: 0, kind: 'lie', lieHeight: 0.4, faceDeg: 0 }, far: { x: 7, z: 0, faceDeg: 0 } });
    pe.apply({ posture: 'lieBack' });
    pump(pe, 40);
    expect(pe._isLyingRoot()).toBe(true);
    pe.apply({ moveTo: { target: 'far' } });
    expect(pe._pendingMove).toBeTruthy();
    pump(pe, 360);
    expect(pe.root.x).toBeCloseTo(7, 0);
    expect(pe.root.pitchDeg).toBeCloseTo(0, 1); // un-lied
  });

  it('defers a move requested while standing on an elevated surface', () => {
    const pe = mk({ far: { x: 6, z: 0, faceDeg: 0 } });
    pe.restore({ pose: {}, root: { x: 0, z: 0, y: 0.75 }, postureName: 'standOn' });
    expect(pe._isElevatedRoot()).toBe(true);
    pe.apply({ moveTo: { target: 'far' } });
    expect(pe._pendingMove).toBeTruthy();
    pump(pe, 360);
    expect(pe.root.x).toBeCloseTo(6, 0);
    expect(pe.root.y).toBeCloseTo(0, 2);
  });
});
