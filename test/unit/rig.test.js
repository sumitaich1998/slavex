// @vitest-environment node
import { describe, it, expect } from 'vitest';
import {
  CONVENTION,
  JOINTS,
  JOINT_NAMES,
  REST_POSE,
  CALIBRATION_POSES,
} from '../../src/character/rig.js';

describe('rig.js — CONVENTION', () => {
  it('is a non-empty trimmed documentation string', () => {
    expect(typeof CONVENTION).toBe('string');
    expect(CONVENTION.length).toBeGreaterThan(100);
    expect(CONVENTION).toBe(CONVENTION.trim());
    expect(CONVENTION).toMatch(/ROTATION CONVENTION/);
  });
});

describe('rig.js — JOINTS topology', () => {
  it('has the expected joint count (21 body + 30 fingers)', () => {
    expect(JOINTS).toHaveLength(51);
  });

  it('lists every parent before its children', () => {
    const seen = new Set();
    for (const j of JOINTS) {
      if (j.parent !== null) expect(seen.has(j.parent)).toBe(true);
      seen.add(j.name);
    }
  });

  it('has exactly one root joint (Hips)', () => {
    const roots = JOINTS.filter((j) => j.parent === null);
    expect(roots).toHaveLength(1);
    expect(roots[0].name).toBe('Hips');
  });

  it('every joint has name/offset/geo/rest with valid shapes', () => {
    for (const j of JOINTS) {
      expect(typeof j.name).toBe('string');
      expect(j.offset).toHaveLength(3);
      expect(j.rest).toHaveLength(3);
      expect(j.geo).toBeTruthy();
      expect(['capsule', 'box', 'sphere']).toContain(j.geo.type);
    }
  });

  it('uses unique joint names', () => {
    expect(new Set(JOINT_NAMES).size).toBe(JOINT_NAMES.length);
  });

  it('generates 15 finger joints per hand (3 segments x 5 fingers)', () => {
    const leftFingers = JOINT_NAMES.filter((n) => /^Left(Thumb|Index|Middle|Ring|Pinky)\d$/.test(n));
    const rightFingers = JOINT_NAMES.filter((n) => /^Right(Thumb|Index|Middle|Ring|Pinky)\d$/.test(n));
    expect(leftFingers).toHaveLength(15);
    expect(rightFingers).toHaveLength(15);
  });

  it('chains finger segments to the correct parents', () => {
    const byName = new Map(JOINTS.map((j) => [j.name, j]));
    expect(byName.get('LeftIndex1').parent).toBe('LeftHand');
    expect(byName.get('LeftIndex2').parent).toBe('LeftIndex1');
    expect(byName.get('LeftIndex3').parent).toBe('LeftIndex2');
    expect(byName.get('RightThumb1').parent).toBe('RightHand');
  });

  it('mirrors the thumb base rotation per side', () => {
    const byName = new Map(JOINTS.map((j) => [j.name, j]));
    expect(byName.get('LeftThumb1').rest[2]).toBe(-40);
    expect(byName.get('RightThumb1').rest[2]).toBe(40);
  });
});

describe('rig.js — JOINT_NAMES', () => {
  it('mirrors JOINTS order', () => {
    expect(JOINT_NAMES).toEqual(JOINTS.map((j) => j.name));
  });

  it('contains the core body joints', () => {
    for (const n of ['Hips', 'Spine', 'Chest', 'Neck', 'Head', 'LeftUpperArm', 'RightFoot']) {
      expect(JOINT_NAMES).toContain(n);
    }
  });
});

describe('rig.js — REST_POSE', () => {
  it('has an entry for every joint', () => {
    expect(Object.keys(REST_POSE).sort()).toEqual([...JOINT_NAMES].sort());
  });

  it('uses copies (not references) of each joint rest array', () => {
    const byName = new Map(JOINTS.map((j) => [j.name, j]));
    for (const name of JOINT_NAMES) {
      expect(REST_POSE[name]).toEqual(byName.get(name).rest);
      expect(REST_POSE[name]).not.toBe(byName.get(name).rest);
    }
  });

  it('rests the arms hanging down (shoulders at +/-90)', () => {
    expect(REST_POSE.LeftUpperArm).toEqual([0, 0, 90]);
    expect(REST_POSE.RightUpperArm).toEqual([0, 0, -90]);
  });
});

describe('rig.js — CALIBRATION_POSES', () => {
  it('exposes the named reference poses', () => {
    expect(Object.keys(CALIBRATION_POSES).sort()).toEqual(
      ['arms_up', 'point_down_left_index', 'sit', 'tpose', 'wave_right'].sort()
    );
  });

  it('only references real joint names', () => {
    for (const pose of Object.values(CALIBRATION_POSES)) {
      for (const name of Object.keys(pose)) {
        expect(JOINT_NAMES).toContain(name);
        expect(pose[name]).toHaveLength(3);
      }
    }
  });

  it('tpose flattens both arms to zero', () => {
    expect(CALIBRATION_POSES.tpose.LeftUpperArm).toEqual([0, 0, 0]);
    expect(CALIBRATION_POSES.tpose.RightUpperArm).toEqual([0, 0, 0]);
  });
});
