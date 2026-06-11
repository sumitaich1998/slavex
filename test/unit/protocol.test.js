// @vitest-environment node
import { describe, it, expect } from 'vitest';
import {
  normalizeAction,
  POSTURES,
  DEFAULT_DURATION_MS,
} from '../../src/protocol.js';

const DEF = { durationMs: DEFAULT_DURATION_MS };

describe('protocol.js exports', () => {
  it('DEFAULT_DURATION_MS is 800', () => {
    expect(DEFAULT_DURATION_MS).toBe(800);
  });

  it('POSTURES is the closed posture enum', () => {
    expect(POSTURES).toEqual([
      'stand', 'standOn', 'sit', 'sitFloor', 'kneel', 'crouch', 'lieBack', 'lieFront', 'lieSide',
    ]);
  });
});

describe('normalizeAction — non-object / empty inputs', () => {
  it.each([
    ['undefined', undefined],
    ['null', null],
    ['a number', 42],
    ['a string', 'hello'],
    ['a boolean', true],
    ['NaN', NaN],
  ])('returns a do-nothing action for %s', (_label, input) => {
    expect(normalizeAction(input)).toEqual(DEF);
  });

  it('returns default for an empty object', () => {
    expect(normalizeAction({})).toEqual(DEF);
  });
});

describe('normalizeAction — durationMs clamping/coercion', () => {
  it.each([
    ['missing -> default', {}, DEFAULT_DURATION_MS],
    ['below min -> clamps to 100', { durationMs: 50 }, 100],
    ['at min', { durationMs: 100 }, 100],
    ['mid value passes through', { durationMs: 600 }, 600],
    ['at max', { durationMs: 12000 }, 12000],
    ['above max -> clamps to 12000', { durationMs: 99999 }, 12000],
    ['numeric string coerced', { durationMs: '500' }, 500],
    ['NaN -> default', { durationMs: NaN }, DEFAULT_DURATION_MS],
    ['non-numeric string -> default', { durationMs: 'abc' }, DEFAULT_DURATION_MS],
    ['null -> Number(null)=0 -> clamps to 100', { durationMs: null }, 100],
    ['zero -> clamps to 100', { durationMs: 0 }, 100],
    ['negative -> clamps to 100', { durationMs: -500 }, 100],
  ])('%s', (_label, input, expected) => {
    expect(normalizeAction(input).durationMs).toBe(expected);
  });
});

describe('normalizeAction — say', () => {
  it('keeps a trimmed non-empty say', () => {
    expect(normalizeAction({ say: '  hi there  ' }).say).toBe('hi there');
  });

  it('omits an empty / whitespace say', () => {
    expect(normalizeAction({ say: '   ' }).say).toBeUndefined();
    expect(normalizeAction({ say: '' }).say).toBeUndefined();
  });

  it('omits a non-string say', () => {
    expect(normalizeAction({ say: 123 }).say).toBeUndefined();
    expect(normalizeAction({ say: { a: 1 } }).say).toBeUndefined();
  });

  it('truncates a very long say to 400 chars', () => {
    const out = normalizeAction({ say: 'x'.repeat(1000) });
    expect(out.say).toHaveLength(400);
  });
});

describe('normalizeAction — posture', () => {
  it.each(POSTURES)('accepts the valid posture %s', (p) => {
    expect(normalizeAction({ posture: p }).posture).toBe(p);
  });

  it('trims surrounding whitespace before validating', () => {
    expect(normalizeAction({ posture: '  sit  ' }).posture).toBe('sit');
  });

  it.each([
    ['unknown', 'floating'],
    ['empty', ''],
    ['garbage', 'asdf'],
  ])('drops an invalid posture (%s)', (_l, p) => {
    expect(normalizeAction({ posture: p }).posture).toBeUndefined();
  });

  it('drops a non-string posture', () => {
    expect(normalizeAction({ posture: 5 }).posture).toBeUndefined();
  });
});

describe('normalizeAction — pose (cleanPose / toTriple / clampAngle)', () => {
  it('keeps a known joint with an array triple', () => {
    const out = normalizeAction({ pose: { RightUpperArm: [1, 2, 3] } });
    expect(out.pose).toEqual({ RightUpperArm: [1, 2, 3] });
  });

  it('clamps angles into [-180,180]', () => {
    const out = normalizeAction({ pose: { Head: [999, -999, 50] } });
    expect(out.pose.Head).toEqual([180, -180, 50]);
  });

  it('accepts an {x,y,z} object triple', () => {
    const out = normalizeAction({ pose: { Head: { x: 10, y: 20, z: 30 } } });
    expect(out.pose.Head).toEqual([10, 20, 30]);
  });

  it('accepts a partial {x} object (missing axes default to 0)', () => {
    const out = normalizeAction({ pose: { Head: { y: 15 } } });
    expect(out.pose.Head).toEqual([0, 15, 0]);
  });

  it('coerces numeric-string angles', () => {
    const out = normalizeAction({ pose: { Head: ['10', '20', '30'] } });
    expect(out.pose.Head).toEqual([10, 20, 30]);
  });

  it('coerces junk angles to 0', () => {
    const out = normalizeAction({ pose: { Head: ['a', null, undefined] } });
    expect(out.pose.Head).toEqual([0, 0, 0]);
  });

  it('drops unknown joints', () => {
    const out = normalizeAction({ pose: { NotAJoint: [1, 2, 3] } });
    expect(out.pose).toBeUndefined();
  });

  it('drops joints with a non-array, non-object triple', () => {
    const out = normalizeAction({ pose: { Head: 'nope' } });
    expect(out.pose).toBeUndefined();
  });

  it('drops an object value with no x/y/z keys', () => {
    const out = normalizeAction({ pose: { Head: { foo: 1 } } });
    expect(out.pose).toBeUndefined();
  });

  it('returns undefined pose for a non-object pose', () => {
    expect(normalizeAction({ pose: 'x' }).pose).toBeUndefined();
    expect(normalizeAction({ pose: null }).pose).toBeUndefined();
  });

  it('keeps the valid joints and drops the invalid ones in a mixed pose', () => {
    const out = normalizeAction({
      pose: { Head: [1, 2, 3], Bogus: [4, 5, 6], Neck: 'x' },
    });
    expect(out.pose).toEqual({ Head: [1, 2, 3] });
  });
});

describe('normalizeAction — sequence (cleanSequence)', () => {
  it('drops a sequence with no frames array', () => {
    expect(normalizeAction({ sequence: {} }).sequence).toBeUndefined();
    expect(normalizeAction({ sequence: { frames: 'x' } }).sequence).toBeUndefined();
    expect(normalizeAction({ sequence: null }).sequence).toBeUndefined();
  });

  it('drops a sequence whose frames are all invalid', () => {
    const out = normalizeAction({ sequence: { frames: [null, 'x', 5] } });
    expect(out.sequence).toBeUndefined();
  });

  it('keeps a time-only frame (lets the engine hold a pose)', () => {
    const out = normalizeAction({ sequence: { frames: [{ t: 0.5 }] } });
    expect(out.sequence).toEqual({ loop: false, frames: [{ t: 0.5 }] });
  });

  it('clamps frame t into [0,1]; first defaults to 0, later default to 1', () => {
    const out = normalizeAction({
      sequence: { frames: [{}, { t: 5 }, { t: -3 }] },
    });
    expect(out.sequence.frames.map((f) => f.t)).toEqual([0, 1, 0]);
  });

  it('cleans frame pose and root', () => {
    const out = normalizeAction({
      sequence: {
        frames: [{ t: 0, pose: { Head: [1, 2, 3], Bad: [0, 0, 0] }, root: { x: 1, bogus: 9 } }],
      },
    });
    expect(out.sequence.frames[0].pose).toEqual({ Head: [1, 2, 3] });
    expect(out.sequence.frames[0].root).toEqual({ x: 1 });
  });

  it('omits frame.pose when it cleans to nothing and frame.root when empty', () => {
    const out = normalizeAction({
      sequence: { frames: [{ t: 0, pose: { Bad: [1, 2, 3] }, root: {} }] },
    });
    expect(out.sequence.frames[0]).toEqual({ t: 0 });
  });

  it.each([
    ['true -> forever', true, true],
    ['number -> floored + clamped', 3.9, 3],
    ['huge number clamped to 1000', 99999, 1000],
    ['negative clamped to 0', -5, 0],
    ['false stays false', false, false],
    ['missing -> false', undefined, false],
    ['non-numeric -> false', 'x', false],
  ])('loop: %s', (_label, loop, expected) => {
    const out = normalizeAction({ sequence: { loop, frames: [{ t: 0 }] } });
    expect(out.sequence.loop).toBe(expected);
  });
});

describe('normalizeAction — moveTo (cleanMoveTo)', () => {
  it('keeps a trimmed target', () => {
    expect(normalizeAction({ moveTo: { target: '  kitchen ' } }).moveTo).toEqual({ target: 'kitchen' });
  });

  it('drops an empty/whitespace target but keeps coords', () => {
    expect(normalizeAction({ moveTo: { target: '   ', x: 1, z: 2 } }).moveTo).toEqual({ x: 1, z: 2 });
  });

  it('keeps x/z/faceDeg coords when present', () => {
    expect(normalizeAction({ moveTo: { x: 1, z: 2, faceDeg: 90 } }).moveTo).toEqual({ x: 1, z: 2, faceDeg: 90 });
  });

  it('coerces coord strings to numbers', () => {
    expect(normalizeAction({ moveTo: { x: '1.5', z: '2' } }).moveTo).toEqual({ x: 1.5, z: 2 });
  });

  it('returns undefined for a moveTo with only faceDeg (no destination)', () => {
    expect(normalizeAction({ moveTo: { faceDeg: 45 } }).moveTo).toBeUndefined();
  });

  it('returns undefined for an empty / non-object moveTo', () => {
    expect(normalizeAction({ moveTo: {} }).moveTo).toBeUndefined();
    expect(normalizeAction({ moveTo: 'x' }).moveTo).toBeUndefined();
    expect(normalizeAction({ moveTo: null }).moveTo).toBeUndefined();
  });

  it('drops a non-string target but keeps x', () => {
    expect(normalizeAction({ moveTo: { target: 5, x: 3 } }).moveTo).toEqual({ x: 3 });
  });
});

describe('normalizeAction — root (cleanTransform)', () => {
  it('keeps x/y/z/faceDeg', () => {
    expect(normalizeAction({ root: { x: 1, y: -0.5, z: 2, faceDeg: 180 } }).root).toEqual({
      x: 1, y: -0.5, z: 2, faceDeg: 180,
    });
  });

  it('coerces numeric strings for x/y/z', () => {
    expect(normalizeAction({ root: { x: '1', y: '2', z: '3' } }).root).toEqual({ x: 1, y: 2, z: 3 });
  });

  it('includes faceDeg only when defined', () => {
    expect(normalizeAction({ root: { x: 1 } }).root).toEqual({ x: 1 });
  });

  it('coerces a non-numeric faceDeg to 0 (since it is defined)', () => {
    expect(normalizeAction({ root: { faceDeg: 'x' } }).root).toEqual({ faceDeg: 0 });
  });

  it('returns undefined for empty / non-object root', () => {
    expect(normalizeAction({ root: {} }).root).toBeUndefined();
    expect(normalizeAction({ root: 'x' }).root).toBeUndefined();
    expect(normalizeAction({ root: null }).root).toBeUndefined();
  });

  it('omits a coordinate that cannot be coerced to a finite number', () => {
    expect(normalizeAction({ root: { x: 'abc', y: 2 } }).root).toEqual({ y: 2 });
  });
});

describe('normalizeAction — lookAt', () => {
  it('keeps a numeric [x,y,z] triple', () => {
    expect(normalizeAction({ lookAt: [1, 2, 3] }).lookAt).toEqual([1, 2, 3]);
  });

  it('coerces numeric strings / junk inside a 3-tuple', () => {
    expect(normalizeAction({ lookAt: ['1', 'x', 3] }).lookAt).toEqual([1, 0, 3]);
  });

  it.each([
    ['too short', [1, 2]],
    ['too long', [1, 2, 3, 4]],
    ['not an array', { x: 1 }],
    ['empty', []],
  ])('omits a non 3-length lookAt (%s)', (_l, v) => {
    expect(normalizeAction({ lookAt: v }).lookAt).toBeUndefined();
  });
});

describe('normalizeAction — combined + safety net', () => {
  it('assembles a full multi-field action', () => {
    const out = normalizeAction({
      say: 'go',
      durationMs: 2500,
      posture: 'sit',
      pose: { Head: [1, 2, 3] },
      moveTo: { target: 'kitchen' },
      root: { y: -0.45 },
      lookAt: [0, 1, 0],
    });
    expect(out).toEqual({
      durationMs: 2500,
      say: 'go',
      posture: 'sit',
      pose: { Head: [1, 2, 3] },
      moveTo: { target: 'kitchen' },
      root: { y: -0.45 },
      lookAt: [0, 1, 0],
    });
  });

  it('falls back to a safe action if processing throws (e.g. a Symbol coercion)', () => {
    // Number(Symbol()) throws — exercises the outer try/catch safety net.
    const out = normalizeAction({ lookAt: [1, 2, Symbol('x')] });
    expect(out).toEqual(DEF);
  });
});
