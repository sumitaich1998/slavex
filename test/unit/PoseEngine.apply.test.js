// =============================================================================
// PoseEngine.apply.test.js — apply() input handling: pose / sequence / root /
// lookAt / combinations / the never-throw safety net.
// =============================================================================
import { describe, it, expect } from 'vitest';
import { PoseEngine } from '../../src/character/PoseEngine.js';
import { REST_POSE } from '../../src/character/rig.js';
import { DEFAULT_DURATION_MS } from '../../src/protocol.js';
import { fakeCharacter } from '../helpers/fakes.js';

const BOUNDS = { minX: -50, maxX: 50, minZ: -50, maxZ: 50 };
function mk(locations = {}, opts = {}) {
  return new PoseEngine(fakeCharacter(), locations, { colliders: [], bounds: BOUNDS, ...opts });
}
function pump(pe, n = 30, dt = 0.05) {
  for (let i = 0; i < n; i++) pe.update(dt);
}

describe('apply() — return value + say memory', () => {
  it('returns the normalized action', () => {
    const pe = mk();
    const out = pe.apply({ pose: { Head: [1, 2, 3] }, durationMs: 1234 });
    expect(out).toEqual({ durationMs: 1234, pose: { Head: [1, 2, 3] } });
  });

  it('returns a do-nothing action for empty input (never throws)', () => {
    const pe = mk();
    expect(pe.apply({})).toEqual({ durationMs: DEFAULT_DURATION_MS });
    expect(pe.apply(undefined)).toEqual({ durationMs: DEFAULT_DURATION_MS });
  });

  it('remembers a trimmed say', () => {
    const pe = mk();
    pe.apply({ say: '  hello world  ' });
    expect(pe._lastSay).toBe('hello world');
  });

  it('leaves the prior say untouched when an action has none', () => {
    const pe = mk();
    pe.apply({ say: 'first' });
    pe.apply({ pose: { Head: [1, 0, 0] } });
    expect(pe._lastSay).toBe('first');
  });
});

describe('apply() — pose', () => {
  it('tweens a single joint to its target', () => {
    const pe = mk();
    pe.apply({ pose: { Head: [30, 0, 0] }, durationMs: 800 });
    pump(pe, 20);
    expect(pe.currentPose.Head[0]).toBeCloseTo(30, 1);
    expect(pe.character.writes.get('Head')).toBeTruthy();
  });

  it('merges a partial pose: untouched joints hold their prior target', () => {
    const pe = mk();
    pe.apply({ pose: { Head: [30, 0, 0] } });
    pump(pe, 20);
    pe.apply({ pose: { Neck: [15, 0, 0] } });
    pump(pe, 20);
    expect(pe.currentPose.Head[0]).toBeCloseTo(30, 1); // still held
    expect(pe.currentPose.Neck[0]).toBeCloseTo(15, 1); // newly retargeted
  });

  it('mid-tween snapshot is between start and target', () => {
    const pe = mk();
    pe.apply({ pose: { Head: [90, 0, 0] }, durationMs: 1000 });
    pump(pe, 5); // ~250ms in
    const a = pe.currentPose.Head[0];
    expect(a).toBeGreaterThan(0);
    expect(a).toBeLessThan(90);
  });
});

describe('apply() — sequence playback', () => {
  const frames = [
    { t: 0, pose: { Head: [10, 0, 0] } },
    { t: 1, pose: { Head: [40, 0, 0] } },
  ];

  it('loops forever when loop:true', () => {
    const pe = mk();
    pe.apply({ sequence: { loop: true, frames } });
    pump(pe, 120);
    expect(pe._seq).toBeTruthy();
    expect(pe._seq.loopsDone).toBeGreaterThanOrEqual(1);
  });

  it('loops a fixed number of times then stops (loop:N)', () => {
    const pe = mk();
    pe.apply({ sequence: { loop: 2, frames } });
    pump(pe, 120);
    expect(pe._seq).toBeNull();
    expect(pe.currentPose.Head[0]).toBeCloseTo(40, 1); // holds last frame
  });

  it.each([
    ['false', false],
    ['0', 0],
  ])('plays exactly once when loop:%s', (_label, loop) => {
    const pe = mk();
    pe.apply({ sequence: { loop, frames } });
    pump(pe, 60);
    expect(pe._seq).toBeNull();
    expect(pe.currentPose.Head[0]).toBeCloseTo(40, 1);
  });

  it('accepts a time-only frame (no pose / no root)', () => {
    const pe = mk();
    pe.apply({ sequence: { frames: [{ t: 0.5 }] } });
    pump(pe, 20);
    expect(pe._seq).toBeNull();
  });

  it('drives the root from sequence frame.root deltas', () => {
    const pe = mk();
    pe.apply({ sequence: { frames: [{ t: 0, root: { x: 1 } }, { t: 1, root: { x: 2 } }] } });
    pump(pe, 40);
    expect(pe.root.x).toBeCloseTo(2, 1);
  });

  it('a fresh pose action cancels a running sequence', () => {
    const pe = mk();
    pe.apply({ sequence: { loop: true, frames } });
    pump(pe, 10);
    pe.apply({ pose: { LeftForearm: [20, 0, 0] } });
    expect(pe._seq).toBeNull();
  });
});

describe('apply() — root only', () => {
  it('tweens the root translation + facing', () => {
    const pe = mk();
    pe.apply({ root: { x: 5, z: -3, faceDeg: 120 } });
    pump(pe, 30);
    expect(pe.root.x).toBeCloseTo(5, 1);
    expect(pe.root.z).toBeCloseTo(-3, 1);
    expect(pe.root.faceDeg).toBeCloseTo(120, 0);
  });

  it('forces pitch/roll to 0 (an upright root un-lies the body) and clears posture', () => {
    const pe = mk();
    pe._posture = 'lieBack';
    pe.apply({ root: { x: 1 } });
    expect(pe._targetRoot.pitchDeg).toBe(0);
    expect(pe._targetRoot.rollDeg).toBe(0);
    expect(pe._posture).toBeNull();
  });

  it('a root action stops any in-progress walk', () => {
    const pe = mk({ spot: { x: 9, z: 0 } });
    pe.apply({ moveTo: { target: 'spot' } });
    pump(pe, 4);
    expect(pe._walking).toBe(true);
    pe.apply({ root: { x: 0 } });
    expect(pe._walking).toBe(false);
  });
});

describe('apply() — lookAt', () => {
  it('stores a copy of the lookAt point', () => {
    const pe = mk();
    const la = [1, 2, 3];
    pe.apply({ lookAt: la });
    expect(pe._lookAt).toEqual([1, 2, 3]);
    expect(pe._lookAt).not.toBe(la);
  });

  it('keeps the previous lookAt when an action omits it', () => {
    const pe = mk();
    pe.apply({ lookAt: [4, 5, 6] });
    pe.apply({ pose: { Head: [1, 0, 0] } });
    expect(pe._lookAt).toEqual([4, 5, 6]);
  });
});

describe('apply() — combinations (moveTo + root + pose)', () => {
  it('walks to the destination while tweening the pose, then applies the arrival facing', () => {
    const pe = mk({ spot: { x: 4, z: 0, faceDeg: 0 } });
    const out = pe.apply({ moveTo: { target: 'spot' }, root: { faceDeg: 90 }, pose: { Head: [20, 0, 0] } });
    expect(out.moveTo).toEqual({ target: 'spot' });
    expect(pe._arrival).toBeTruthy();
    pump(pe, 200);
    expect(pe.root.x).toBeCloseTo(4, 1);
    expect(pe.root.faceDeg).toBeCloseTo(90, 0); // arrival root facing applied
    expect(pe.currentPose.Head[0]).toBeCloseTo(20, 1);
  });
});

describe('apply() — never-throw safety net', () => {
  it('returns a default action if processing throws internally', () => {
    const pe = mk();
    pe.currentPose = null; // clonePose(null) inside apply() will throw
    const out = pe.apply({ pose: { Head: [1, 2, 3] } });
    expect(out).toEqual({ durationMs: DEFAULT_DURATION_MS });
  });

  it('does not propagate the internal error', () => {
    const pe = mk();
    pe.currentPose = null;
    expect(() => pe.apply({ pose: { Head: [1, 2, 3] } })).not.toThrow();
  });
});
