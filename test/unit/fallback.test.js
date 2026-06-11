// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { fallback } from '../../src/agent/fallback.js';
import { REST_POSE, CALIBRATION_POSES } from '../../src/character/rig.js';

describe('fallback() — keyword interpreter', () => {
  it.each(['sit', 'please sit', 'take a seat', 'have a seat down'])(
    'sits for "%s"',
    (text) => {
      const a = fallback(text, {});
      expect(a.pose).toBe(CALIBRATION_POSES.sit);
      expect(a.root).toEqual({ y: -0.45 });
      expect(a.durationMs).toBe(900);
      expect(a.say).toMatch(/Sitting/);
    }
  );

  it.each(['stand', 'get up', 'stand up', 'rest', 'relax', 'reset'])(
    'stands for "%s"',
    (text) => {
      const a = fallback(text, {});
      expect(a.pose).toBe(REST_POSE);
      expect(a.root).toEqual({ y: 0 });
      expect(a.say).toMatch(/Standing/);
    }
  );

  it.each(['t-pose', 'tpose', 't pose'])('t-poses for "%s"', (text) => {
    const a = fallback(text, {});
    expect(a.pose).toBe(CALIBRATION_POSES.tpose);
    expect(a.say).toMatch(/T-pose/);
  });

  it.each(['arms up', 'raise your arms', 'raise both', 'hands up', 'reach up'])(
    'raises arms for "%s"',
    (text) => {
      const a = fallback(text, {});
      expect(a.pose).toBe(CALIBRATION_POSES.arms_up);
      expect(a.say).toMatch(/Arms up/);
    }
  );

  it.each(['wave', 'hello', 'hi ', 'greet'])('waves for "%s"', (text) => {
    const a = fallback(text, {});
    expect(a.sequence).toBeTruthy();
    expect(a.sequence.loop).toBe(2);
    expect(a.sequence.frames).toHaveLength(3);
    expect(a.say).toMatch(/Waving/);
  });

  it('points down when both "point" and "down" present', () => {
    const a = fallback('point down', {});
    expect(a.pose).toBe(CALIBRATION_POSES.point_down_left_index);
    expect(a.say).toMatch(/Pointing down/);
  });

  it('does NOT point-down with only "point" (falls through to default)', () => {
    const a = fallback('point', {});
    // No "down" -> not the point branch; "point" has no other handler -> shrug.
    expect(a.say).toBe('(brain unavailable)');
  });

  describe('walking', () => {
    it.each(['walk', 'go to', 'move to', 'head to', 'walk to'])(
      'walks (default center) for "%s" with no location match',
      (text) => {
        const a = fallback(text, { locations: [] });
        expect(a.moveTo).toEqual({ target: 'center' });
        expect(a.durationMs).toBe(2000);
      }
    );

    it('walks to a matched plain location name', () => {
      const a = fallback('walk to the kitchen', { locations: ['kitchen', 'couch'] });
      expect(a.moveTo).toEqual({ target: 'kitchen' });
      expect(a.durationMs).toBe(2500);
      expect(a.say).toMatch(/Walking to the kitchen/);
    });

    it('matches a camelCase location via its spaced form', () => {
      const a = fallback('go to the living room', { locations: ['livingRoom'] });
      expect(a.moveTo).toEqual({ target: 'livingRoom' });
    });

    it('skips non-matching locations before finding a later match', () => {
      const a = fallback('walk to the kitchen', { locations: ['couch', 'bedRoom', 'kitchen'] });
      expect(a.moveTo).toEqual({ target: 'kitchen' });
    });

    it('falls back to center when locations exist but none match', () => {
      const a = fallback('walk to the moon', { locations: ['couch', 'kitchen'] });
      expect(a.moveTo).toEqual({ target: 'center' });
    });

    it('handles state without a locations array', () => {
      expect(fallback('walk', {}).moveTo).toEqual({ target: 'center' });
      expect(fallback('walk', { locations: 'nope' }).moveTo).toEqual({ target: 'center' });
      expect(fallback('walk', null).moveTo).toEqual({ target: 'center' });
    });
  });

  describe('single arm raises', () => {
    it.each(['raise your right arm', 'lift the right hand', 'right arm up'])(
      'raises the right arm for "%s"',
      (text) => {
        const a = fallback(text, {});
        expect(a.pose).toEqual({ RightUpperArm: [0, 0, 0] });
        expect(a.say).toMatch(/Right arm up/);
      }
    );

    it.each(['raise your left arm', 'lift the left hand', 'left arm up'])(
      'raises the left arm for "%s"',
      (text) => {
        const a = fallback(text, {});
        expect(a.pose).toEqual({ LeftUpperArm: [0, 0, 0] });
        expect(a.say).toMatch(/Left arm up/);
      }
    );

    it('requires both a side and a verb (no verb -> shrug)', () => {
      const a = fallback('your right arm', {});
      expect(a.say).toBe('(brain unavailable)');
    });
  });

  describe('default shrug', () => {
    it.each(['', 'do a backflip', 'xyzzy', undefined, null])(
      'shrugs for unrecognized input %s',
      (text) => {
        const a = fallback(text, {});
        expect(a.pose).toEqual({ LeftUpperArm: [0, 0, 70], RightUpperArm: [0, 0, -70] });
        expect(a.say).toBe('(brain unavailable)');
        expect(a.durationMs).toBe(600);
      }
    );
  });

  it('lower-cases the command before matching', () => {
    expect(fallback('SIT DOWN', {}).say).toMatch(/Sitting/);
    expect(fallback('WAVE', {}).say).toMatch(/Waving/);
  });
});
