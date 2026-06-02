// =============================================================================
// rig.js  —  SHARED CONTRACT (data + convention only; NO THREE objects here)
// =============================================================================
// This file is the single source of truth for the humanoid skeleton: the joint
// topology, names, rest pose, bone geometry hints, and a few calibration poses.
// Character.js builds THREE.Object3D nodes from this data; PoseEngine.js and the
// brain (server/brainPrompt.js) reason about poses in the convention documented
// below. Other agents MUST treat the joint names and the convention as locked.
// -----------------------------------------------------------------------------

/**
 * CONVENTION — how to interpret every joint rotation.
 *
 * Read this carefully; the whole pipeline depends on it.
 */
export const CONVENTION = `
ROTATION CONVENTION (read carefully):

- A "pose" is a map { jointName: [x, y, z] } where x,y,z are LOCAL Euler angles
  in DEGREES. They are applied as an ABSOLUTE local rotation, in order 'XYZ':
      obj.rotation.set(degToRad(x), degToRad(y), degToRad(z))   // THREE 'XYZ'
  The value REPLACES the joint's current local rotation (it is NOT added to the
  rest pose). To leave the body at rest, emit REST_POSE values; to leave a joint
  untouched, simply OMIT it from the pose (unspecified joints keep their current
  value).

- Each joint has its own LOCAL frame. At rest the frame is oriented so that the
  joint's local +Y axis points ALONG THE BONE toward its (primary) child
  (distal direction). For the torso chain (Hips->Spine->Chest->Neck->Head) this
  means +Y points up; for the arms +Y points down the arm toward the hand; for
  the legs +Y points down toward the foot; for the feet +Y points forward toward
  the toes; for the fingers +Y points outward toward the fingertip.

- The character stands at the world origin and FACES world +Z. World axes:
  +X = the character's right, +Y = up, +Z = forward (the way it faces).
  The torso joints are world-aligned at rest (their local +Z = world +Z forward,
  local +X = world +X = the character's anatomical right). Limb joints are
  rotated so their +Y runs down the bone (see REST_POSE), so a limb joint's local
  axes are NOT world-aligned — reason about limbs using the CALIBRATION_POSES
  examples rather than world intuition.

- Angles are clamped to [-180, 180] degrees by protocol.normalizeAction().

Because limb frames are rotated, the CALIBRATION_POSES below are the ground truth:
use them as worked examples of "what numbers produce what posture".
`.trim();

// Small helper for legibility of the data below. Pure data still — not exported
// as behavior, just used to build the JOINTS array.
const cap = (radius, length) => ({ type: 'capsule', size: { radius, length } });
const box = (x, y, z) => ({ type: 'box', size: [x, y, z] });
const sph = (radius) => ({ type: 'sphere', size: { radius } });

// -----------------------------------------------------------------------------
// Finger generator. Produces the 15 joints (5 fingers x 3 segments) for a hand.
// Offsets for the base (segment 1) are expressed in the HAND's local frame
// (X = across the palm, Y = toward the fingertips, Z = palm-forward). The same
// local offsets are reused for both hands; because the left/right hand frames are
// mirror images in world space, identical local offsets produce a mirrored hand.
// Subsequent segments simply chain along +Y (down the finger).
// -----------------------------------------------------------------------------
function makeFingers(side /* 'Left' | 'Right' */) {
  const hand = `${side}Hand`;
  const thumbSign = side === 'Left' ? -1 : 1;
  // [name, baseOffset(in hand frame), segLengths, baseRest]
  const fingers = [
    { key: 'Thumb', base: [-0.045, 0.04, 0.025], lens: [0.035, 0.03, 0.025], rest: [0, 0, 40 * thumbSign] },
    { key: 'Index', base: [-0.035, 0.10, 0.006], lens: [0.04, 0.032, 0.025], rest: [0, 0, 0] },
    { key: 'Middle', base: [-0.012, 0.105, 0.006], lens: [0.042, 0.034, 0.027], rest: [0, 0, 0] },
    { key: 'Ring', base: [0.012, 0.10, 0.006], lens: [0.04, 0.032, 0.025], rest: [0, 0, 0] },
    { key: 'Pinky', base: [0.035, 0.092, 0.006], lens: [0.032, 0.026, 0.02], rest: [0, 0, 0] },
  ];
  const out = [];
  for (const f of fingers) {
    for (let seg = 1; seg <= 3; seg++) {
      const name = `${side}${f.key}${seg}`;
      const parent = seg === 1 ? hand : `${side}${f.key}${seg - 1}`;
      const offset = seg === 1 ? f.base.slice() : [0, f.lens[seg - 2], 0];
      const rest = seg === 1 ? f.rest.slice() : [0, 0, 0];
      out.push({ name, parent, offset, geo: cap(0.012, Math.max(0.005, f.lens[seg - 1] - 0.012)), rest });
    }
  }
  return out;
}

// -----------------------------------------------------------------------------
// JOINTS — ORDERED parent-before-child. This ordering is required so Character.js
// can build the hierarchy in a single pass.
//   name   : unique joint name (the contract)
//   parent : parent joint name, or null for the root
//   offset : [x,y,z] position relative to the parent joint, in meters,
//            expressed in the PARENT joint's local frame
//   geo    : a hint for the placeholder bone mesh (Character.js); shape spans
//            from the joint toward its child along the joint's local +Y
//   rest   : default LOCAL euler [x,y,z] in degrees (the A-pose / standing pose)
// -----------------------------------------------------------------------------
export const JOINTS = [
  // --- Torso / head (world-aligned, +Y up) ---
  { name: 'Hips', parent: null, offset: [0, 0.95, 0], geo: box(0.28, 0.16, 0.18), rest: [0, 0, 0] },
  { name: 'Spine', parent: 'Hips', offset: [0, 0.16, 0], geo: box(0.26, 0.16, 0.16), rest: [0, 0, 0] },
  { name: 'Chest', parent: 'Spine', offset: [0, 0.16, 0], geo: box(0.32, 0.22, 0.19), rest: [0, 0, 0] },
  { name: 'Neck', parent: 'Chest', offset: [0, 0.22, 0], geo: cap(0.045, 0.05), rest: [0, 0, 0] },
  { name: 'Head', parent: 'Neck', offset: [0, 0.10, 0], geo: sph(0.12), rest: [0, 0, 0] },

  // --- Left arm (rest: clavicle points left, arm hangs straight down) ---
  { name: 'LeftShoulder', parent: 'Chest', offset: [0, 0.16, 0], geo: cap(0.045, 0.08), rest: [0, 0, 90] },
  { name: 'LeftUpperArm', parent: 'LeftShoulder', offset: [0, 0.18, 0], geo: cap(0.055, 0.2), rest: [0, 0, 90] },
  { name: 'LeftForearm', parent: 'LeftUpperArm', offset: [0, 0.28, 0], geo: cap(0.05, 0.18), rest: [0, 0, 0] },
  { name: 'LeftHand', parent: 'LeftForearm', offset: [0, 0.26, 0], geo: box(0.09, 0.1, 0.04), rest: [0, 0, 0] },

  // --- Right arm (mirror of left) ---
  { name: 'RightShoulder', parent: 'Chest', offset: [0, 0.16, 0], geo: cap(0.045, 0.08), rest: [0, 0, -90] },
  { name: 'RightUpperArm', parent: 'RightShoulder', offset: [0, 0.18, 0], geo: cap(0.055, 0.2), rest: [0, 0, -90] },
  { name: 'RightForearm', parent: 'RightUpperArm', offset: [0, 0.28, 0], geo: cap(0.05, 0.18), rest: [0, 0, 0] },
  { name: 'RightHand', parent: 'RightForearm', offset: [0, 0.26, 0], geo: box(0.09, 0.1, 0.04), rest: [0, 0, 0] },

  // --- Left leg (rest: straight down, foot forward) ---
  { name: 'LeftUpLeg', parent: 'Hips', offset: [-0.1, -0.06, 0], geo: cap(0.085, 0.3), rest: [0, 0, 180] },
  { name: 'LeftLeg', parent: 'LeftUpLeg', offset: [0, 0.42, 0], geo: cap(0.06, 0.32), rest: [0, 0, 0] },
  { name: 'LeftFoot', parent: 'LeftLeg', offset: [0, 0.42, 0], geo: box(0.09, 0.18, 0.07), rest: [90, 0, 0] },
  { name: 'LeftToe', parent: 'LeftFoot', offset: [0, 0.16, 0], geo: box(0.08, 0.05, 0.05), rest: [0, 0, 0] },

  // --- Right leg (mirror of left) ---
  { name: 'RightUpLeg', parent: 'Hips', offset: [0.1, -0.06, 0], geo: cap(0.085, 0.3), rest: [0, 0, 180] },
  { name: 'RightLeg', parent: 'RightUpLeg', offset: [0, 0.42, 0], geo: cap(0.06, 0.32), rest: [0, 0, 0] },
  { name: 'RightFoot', parent: 'RightLeg', offset: [0, 0.42, 0], geo: box(0.09, 0.18, 0.07), rest: [90, 0, 0] },
  { name: 'RightToe', parent: 'RightFoot', offset: [0, 0.16, 0], geo: box(0.08, 0.05, 0.05), rest: [0, 0, 0] },

  // --- Fingers (15 per hand) ---
  ...makeFingers('Left'),
  ...makeFingers('Right'),
];

/** Ordered list of all joint names (the contract surface other code relies on). */
export const JOINT_NAMES = JOINTS.map((j) => j.name);

/** REST_POSE = { jointName: [x,y,z] } default local euler degrees for every joint. */
export const REST_POSE = Object.fromEntries(JOINTS.map((j) => [j.name, j.rest.slice()]));

// -----------------------------------------------------------------------------
// CALIBRATION_POSES — named, anatomically-reasonable reference poses expressed in
// the convention above. Partial by design (only the joints that matter). These
// double as (a) ground truth for rendering verification and (b) worked examples
// in the brain prompt. Later agents will fine-tune the exact angles.
// -----------------------------------------------------------------------------
export const CALIBRATION_POSES = {
  // Arms straight out to the sides, horizontal (the classic T).
  tpose: {
    LeftUpperArm: [0, 0, 0],
    LeftForearm: [0, 0, 0],
    RightUpperArm: [0, 0, 0],
    RightForearm: [0, 0, 0],
  },

  // Both arms raised straight overhead.
  arms_up: {
    LeftUpperArm: [0, 0, -90],
    LeftForearm: [0, 0, 0],
    RightUpperArm: [0, 0, 90],
    RightForearm: [0, 0, 0],
  },

  // Right arm out to the side with the forearm raised vertically (one wave frame).
  wave_right: {
    RightUpperArm: [0, 0, -10],
    RightForearm: [0, 0, 90],
    RightHand: [0, 0, 0],
  },

  // Left index finger extended downward (rest), the other left fingers curled in.
  point_down_left_index: {
    LeftThumb1: [60, 0, 40],
    LeftThumb2: [50, 0, 0],
    LeftMiddle1: [80, 0, 0],
    LeftMiddle2: [80, 0, 0],
    LeftMiddle3: [70, 0, 0],
    LeftRing1: [80, 0, 0],
    LeftRing2: [80, 0, 0],
    LeftRing3: [70, 0, 0],
    LeftPinky1: [80, 0, 0],
    LeftPinky2: [80, 0, 0],
    LeftPinky3: [70, 0, 0],
    LeftIndex1: [0, 0, 0],
    LeftIndex2: [0, 0, 0],
    LeftIndex3: [0, 0, 0],
  },

  // Seated: hips and knees flexed ~90deg (thighs forward, shins down).
  // Pair this with a root drop (e.g. root.y = -0.45) to actually sit on a seat.
  sit: {
    LeftUpLeg: [90, 0, 0],
    LeftLeg: [90, 0, 0],
    RightUpLeg: [90, 0, 0],
    RightLeg: [90, 0, 0],
  },
};
