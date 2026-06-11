// @vitest-environment node
// =============================================================================
// CharacterMannequin — skeleton generated 1:1 from rig.js, shells, decorations,
// and the canonical character interface. Uses REAL three.js objects.
// =============================================================================
import { describe, it, expect, vi } from 'vitest';
import { CharacterMannequin } from '../../src/character/CharacterMannequin.js';
import { Character, CharacterManager, CharacterHuman } from '../../src/character/Character.js';
import { JOINTS, JOINT_NAMES } from '../../src/character/rig.js';

const D2R = Math.PI / 180;

// Spec copy of the source's ball-joint list (intentionally duplicated: the test
// pins the visual contract, not the implementation constant).
const BALL_JOINTS = new Set([
  'Neck',
  'LeftShoulder', 'LeftUpperArm', 'LeftForearm', 'LeftHand',
  'RightShoulder', 'RightUpperArm', 'RightForearm', 'RightHand',
  'LeftUpLeg', 'LeftLeg', 'LeftFoot',
  'RightUpLeg', 'RightLeg', 'RightFoot',
]);
const isFinger = (name) => /(?:Thumb|Index|Middle|Ring|Pinky)\d$/.test(name);

/** Expected pivot-ball radius per the visual spec (0 = no ball). */
function expectedBallRadius(j) {
  if (isFinger(j.name)) return 0.013;
  if (!BALL_JOINTS.has(j.name)) return 0;
  const r = j.geo?.type === 'capsule' ? j.geo.size.radius : 0.045;
  return r * 1.18;
}

describe('compat shim (Character.js)', () => {
  it('re-exports the mannequin as Character plus the other bodies', () => {
    expect(Character).toBe(CharacterMannequin);
    expect(typeof CharacterManager).toBe('function');
    expect(typeof CharacterHuman).toBe('function');
  });
});

describe('skeleton construction', () => {
  const char = new CharacterMannequin();

  it('names the root group', () => {
    expect(char.object3D.name).toBe('CharacterMannequin');
  });

  it('creates exactly one joint node per canonical joint', () => {
    expect(Object.keys(char.joints).sort()).toEqual([...JOINT_NAMES].sort());
  });

  it.each(JOINTS.map((j) => [j.name, j]))('joint %s carries its rig offset/rest and parent', (_name, j) => {
    const node = char.joints[j.name];
    expect(node).toBeTruthy();
    const expectedParent = j.parent ? char.joints[j.parent] : char.object3D;
    expect(node.parent).toBe(expectedParent);
    expect(node.position.toArray().map((v) => +v.toFixed(6))).toEqual(j.offset.map((v) => +v.toFixed(6)));
    expect(node.rotation.order).toBe('XYZ');
    expect(node.rotation.x).toBeCloseTo(j.rest[0] * D2R, 10);
    expect(node.rotation.y).toBeCloseTo(j.rest[1] * D2R, 10);
    expect(node.rotation.z).toBeCloseTo(j.rest[2] * D2R, 10);
  });

  it.each(JOINTS.map((j) => [j.name, j]))('joint %s carries the right shell geometry', (_name, j) => {
    const node = char.joints[j.name];
    const ballR = expectedBallRadius(j);
    const meshes = node.children.filter((c) => c.isMesh);
    let idx = 0;

    if (ballR > 0) {
      const ball = meshes[idx++];
      expect(ball.geometry.constructor.name).toBe('SphereGeometry');
      expect(ball.geometry.parameters.radius).toBeCloseTo(ballR, 10);
      expect(ball.position.y).toBe(0); // ball sits at the pivot
    }

    const shell = meshes[idx];
    expect(shell).toBeTruthy();
    if (j.geo.type === 'capsule') {
      expect(shell.geometry.constructor.name).toBe('CapsuleGeometry');
      expect(shell.position.y).toBeCloseTo(j.geo.size.length / 2 + j.geo.size.radius, 10);
    } else if (j.geo.type === 'sphere') {
      expect(shell.geometry.constructor.name).toBe('SphereGeometry');
      expect(shell.position.y).toBeCloseTo(j.geo.size.radius, 10);
    } else {
      const [, sy] = j.geo.size;
      expect(shell.geometry.constructor.name).toBe('RoundedBoxGeometry');
      expect(shell.position.y).toBeCloseTo(sy / 2, 10);
    }
  });

  it('every generated mesh casts and receives shadows', () => {
    let count = 0;
    char.object3D.traverse((o) => {
      if (!o.isMesh) return;
      count++;
      expect(o.castShadow).toBe(true);
      expect(o.receiveShadow).toBe(true);
    });
    expect(count).toBeGreaterThan(JOINTS.length); // shells + balls + decorations
  });
});

describe('decorations', () => {
  const char = new CharacterMannequin();

  it('squashes the head sphere into an egg and adds visor + eyes', () => {
    const head = char.joints.Head;
    const meshes = head.children.filter((c) => c.isMesh);
    const sphere = meshes.find((m) => m.geometry.constructor.name === 'SphereGeometry');
    expect(sphere.scale.x).toBeCloseTo(0.94);
    expect(sphere.scale.y).toBeCloseTo(1.08);
    expect(sphere.scale.z).toBeCloseTo(1.0);

    const visor = meshes.find((m) => m.geometry.constructor.name === 'RoundedBoxGeometry');
    expect(visor.position.z).toBeCloseTo(0.085);

    const eyes = meshes.filter(
      (m) => m.geometry.constructor.name === 'SphereGeometry' && m.geometry.parameters.radius === 0.012
    );
    expect(eyes).toHaveLength(2);
    expect(eyes.map((e) => +e.position.x.toFixed(3)).sort((a, b) => a - b)).toEqual([-0.045, 0.045]);
  });

  it('adds the chest emblem facing +Z', () => {
    const chest = char.joints.Chest;
    const emblem = chest.children
      .filter((c) => c.isMesh)
      .find((m) => m.geometry.constructor.name === 'SphereGeometry' && m.scale.z < 1);
    expect(emblem).toBeTruthy();
    expect(emblem.scale.toArray().map((v) => +v.toFixed(2))).toEqual([1, 1.3, 0.4]);
    expect(emblem.position.z).toBeCloseTo(0.1);
  });

  it('fingers get knuckle balls of radius 0.013', () => {
    const fingerJoints = JOINTS.filter((j) => isFinger(j.name));
    expect(fingerJoints.length).toBeGreaterThanOrEqual(30);
    for (const j of fingerJoints) {
      const ball = char.joints[j.name].children.find(
        (c) => c.isMesh && c.geometry.constructor.name === 'SphereGeometry' && c.geometry.parameters.radius === 0.013
      );
      expect(ball, j.name).toBeTruthy();
    }
  });

  it('honours a custom palette', () => {
    const red = new CharacterMannequin({ palette: { body: 0xff0000, accent: 0x00ff00 } });
    const torsoShell = red.joints.Chest.children.find(
      (c) => c.isMesh && c.geometry.constructor.name !== 'SphereGeometry'
    );
    expect(torsoShell.material.color.getHex()).toBe(0xff0000);
    const emblem = red.joints.Chest.children.find(
      (c) => c.isMesh && c.geometry.constructor.name === 'SphereGeometry' && c.scale.z < 1
    );
    expect(emblem.material.color.getHex()).toBe(0x00ff00);
  });
});

describe('canonical interface', () => {
  it('getJoint / hasJoint', () => {
    const char = new CharacterMannequin();
    expect(char.getJoint('Head')).toBe(char.joints.Head);
    expect(char.getJoint('Nope')).toBeUndefined();
    expect(char.hasJoint('LeftIndex2')).toBe(true);
    expect(char.hasJoint('Nope')).toBe(false);
  });

  it('setCanonicalRotation applies absolute local XYZ degrees', () => {
    const char = new CharacterMannequin();
    char.setCanonicalRotation('RightUpperArm', [10, -20, 90]);
    const r = char.joints.RightUpperArm.rotation;
    expect(r.x).toBeCloseTo(10 * D2R, 10);
    expect(r.y).toBeCloseTo(-20 * D2R, 10);
    expect(r.z).toBeCloseTo(90 * D2R, 10);
    expect(r.order).toBe('XYZ');
  });

  it('ignores unknown joints and missing eulers', () => {
    const char = new CharacterMannequin();
    const before = char.joints.Head.rotation.toArray();
    expect(() => char.setCanonicalRotation('NotAJoint', [1, 2, 3])).not.toThrow();
    expect(() => char.setCanonicalRotation('Head', null)).not.toThrow();
    expect(char.joints.Head.rotation.toArray()).toEqual(before);
  });

  it('update is a strict no-op (PoseEngine owns motion)', () => {
    const char = new CharacterMannequin();
    char.setCanonicalRotation('Head', [5, 6, 7]);
    const before = char.joints.Head.rotation.toArray();
    char.update(0.16);
    expect(char.joints.Head.rotation.toArray()).toEqual(before);
  });

  it('dispose releases geometries and materials, tolerating partial entries', () => {
    const char = new CharacterMannequin();
    const someMesh = char._meshes[0];
    const geoSpy = vi.spyOn(someMesh.geometry, 'dispose');
    const matSpy = vi.spyOn(char._meshes[0].material, 'dispose');
    // Defensive tolerance: entries without geometry/dispose must not break disposal.
    char._meshes.push({ geometry: undefined });
    char._mats.push({});
    expect(() => char.dispose()).not.toThrow();
    expect(geoSpy).toHaveBeenCalled();
    expect(matSpy).toHaveBeenCalled();
  });
});

describe('decoration edge cases (direct helper probes)', () => {
  it('_decorate skips the shell when _makeBoneMesh yields nothing', async () => {
    const { Object3D } = await import('three');
    const char = new CharacterMannequin();
    vi.spyOn(char, '_makeBoneMesh').mockReturnValue(null);
    const node = new Object3D();
    char._decorate({ name: 'Spine', geo: { type: 'box', size: [0.1, 0.1, 0.1] } }, node);
    // No shell mesh was attached (Spine has no ball joint either).
    expect(node.children.filter((c) => c.isMesh)).toHaveLength(0);
  });

  it('_decorateHead tolerates a head node without its base sphere', async () => {
    const { Object3D } = await import('three');
    const char = new CharacterMannequin();
    const bareHead = new Object3D();
    expect(() => char._decorateHead(bareHead)).not.toThrow();
    // Visor + two accent eyes still attach.
    expect(bareHead.children).toHaveLength(3);
  });
});
