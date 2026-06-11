// =============================================================================
// PoseEngine.js  —  applies Actions to the Character and interpolates over time.
// =============================================================================
// Contract (PUBLIC API — unchanged):
//   new PoseEngine(character, locations)
//     .apply(action)        // accepts a raw or normalized Action
//     .update(dt)           // call every frame (dt in seconds)
//     .getStateSummary()    // compact state for the brain
//
// The `character` is model-agnostic. The engine ONLY talks to it through the
// canonical interface:
//   - character.object3D                      (THREE.Object3D root; pos + rotation.y)
//   - character.setCanonicalRotation(name,[x,y,z]deg)  (write a joint, XYZ degrees)
//   - character.hasJoint(name)                (does this body have that joint?)
//   - character.update(dt)                    (driven by main.js, NOT here)
// It never reads character.joints — different bodies may not expose it.
//
// Phase 1 deepens the engine WITHOUT changing the surface above:
//   - quaternion-slerp pose interpolation (gimbal-safe), with partial-pose merge
//   - a procedural walk cycle overlaid on top of the base pose during locomotion
//   - basic lookAt head/neck aiming (clamped additive bias)
//   - subtle idle life (breathing / weight shift) when fully settled
// All overlays are composed on top of the interpolated BASE pose each frame; the
// base pose itself is never mutated by an overlay, so overlays cannot accumulate.
// =============================================================================

import * as THREE from 'three';
import { REST_POSE } from './rig.js';
import { normalizeAction, DEFAULT_DURATION_MS } from '../protocol.js';
import {
  NavGrid,
  resolveCollision,
  roomAt,
  colliders as APT_COLLIDERS,
  walkableBounds as APT_BOUNDS,
  BODY_RADIUS,
} from '../scene/nav.js';

const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;

// --- locomotion tuning -------------------------------------------------------
const WALK_SPEED = 1.4; // meters / second
const ARRIVE_EPS = 0.05; // meters
const STRIDE_LENGTH = 1.4; // meters per full gait cycle (2*PI of phase) — ties
//                            foot phase to ground distance so feet don't skate.
const TURN_RATE = 8; // higher = snappier turn-to-travel-direction
const ARRIVE_TURN_MS = 350; // settle-turn to a location's faceDeg after arriving
const FORWARD_STEP = 2.5; // meters for a bare "walk" with no named/explicit dest

// --- collision / pathfinding -------------------------------------------------
const BODY_R = BODY_RADIUS; // body modelled as a circle of this radius in XZ
const NAV_CELL = 0.1; // A* grid resolution (meters)
// Swept per-frame collision: sub-step size must be SMALLER than the thinnest wall
// (0.12m) so a fast root/sequence tween can't skip across it in one frame.
const COLLIDE_STEP = 0.05;
// A single-frame root jump larger than this is treated as a teleport/placement
// (resolve the destination only) rather than physical travel (sweep the path).
// Human-scale motion never exceeds this per frame (walk ~0.07m, fast tween ~0.25m).
const COLLIDE_SWEEP_MAX = 0.75;
// How far (along the seat's facing) to stand before sitting / after standing, so
// the body walks up to furniture and settles ONTO it rather than clipping through.
const APPROACH_DIST = 0.55;
// Auto stand-up transition time when a move is requested while sitting / lying.
const STANDUP_MS = 500;
// root.y at or below this reads as "seated" (smallest real sit drop is ~-0.22).
const SIT_Y_THRESH = -0.12;
// Walk watchdog: give up (stop gracefully) after this fraction beyond the
// straight-line ETA, plus a base, so a wedged path never spins forever.
const WALK_TIME_SLACK = 2.5;
const WALK_TIME_BASE_MS = 3000;
const WALK_TIME_MAX_MS = 30000;

// Keep the body on the walkable floor (never march off into / through the walls).
// Derived per-instance from the bounding box of the known locations (so it tracks
// whatever apartment we're dropped into) plus this margin; falls back to a sane
// box when no locations are supplied.
const BOUNDS_MARGIN = 0.7; // meters of slack beyond the furthest known location
const DEFAULT_BOUNDS = { minX: -5.5, maxX: 5.5, minZ: -4.0, maxZ: 4.0 };

// Articles / verbs to strip when fuzzy-matching a spoken destination to a key.
const TARGET_STOPWORDS =
  /\b(?:the|a|an|to|toward|towards|into|onto|over|at|in|on|my|our|your|please|go|goto|walk|head|move|come|step|get)\b/g;

// --- walk-cycle amplitudes (radians) -----------------------------------------
const A_HIP = 25 * D2R; // thigh fore/aft swing
const A_KNEE = 42 * D2R; // peak knee flexion during swing
const A_ARM = 20 * D2R; // upper-arm counter-swing
const A_CHESTYAW = 5 * D2R; // shoulders rotate with the stride...
const A_HIPYAW = 4 * D2R; // ...pelvis counter-rotates
const A_HIPROLL = 3 * D2R; // slight pelvic list
const WALK_BOB = 0.035; // meters of vertical bob (2x per stride)

// --- lookAt tuning -----------------------------------------------------------
const HEAD_HEIGHT = 1.6; // approx world height of the head above root.y
const LOOK_YAW_MAX = 70; // deg, total head+neck yaw budget
const LOOK_PITCH_MAX = 45; // deg

// --- idle "life" tuning (very small) -----------------------------------------
const BREATHE_W = (2 * Math.PI) / 4.0; // ~4s breathing period
const SWAY_W = (2 * Math.PI) / 7.0; // ~7s weight-shift period
const IDLE_SPINE = 0.5 * D2R;
const IDLE_CHEST = 0.8 * D2R;
const IDLE_HEAD = 0.6 * D2R;
const IDLE_HIP = 0.5 * D2R;

// --- blend times (seconds to go 0->1) ----------------------------------------
const WALK_BLEND_TIME = 0.25;
const IDLE_BLEND_TIME = 0.6;
const LOOK_BLEND_TIME = 0.3;

// --- state summary -----------------------------------------------------------
// A joint axis within this many degrees of its REST value reads as "at rest" and
// is OMITTED from the reported/serialized pose (keeps it compact; a fully neutral
// body reports {} and atRest:true). Small enough to capture intentional poses,
// big enough to ignore slerp/round-trip numerical noise.
const POSE_REST_EPS_DEG = 2;
// Cap the reported non-rest joints so the state stays bounded even for a complex
// full-body pose (the most-deviated joints are kept first). A neutral body => {}.
const POSE_REPORT_MAX = 24;
// Cap the occupiable-surfaces list reported to the brain (keeps the state small).
const SURFACE_REPORT_MAX = 32;
// Cap the human-readable currentAction descriptor length (keeps the state small).
const ACTION_DESC_MAX = 80;

// --- furniture settle (sit-on / lie-on) --------------------------------------
// STAND_HIP_Y mirrors rig.js Hips offset.y: the world height of the pelvis when
// root.y === 0 (feet on the floor). We move root.y so the pelvis lands ON a seat
// (sit) or the whole body lies ON a mattress (lie) — the engine owns this so the
// body never floats at standing height with bent legs (the "sits in the air" bug).
const STAND_HIP_Y = 0.95;
const SIT_HIP_ABOVE_SEAT = 0.07; // pelvis rests slightly above the seat surface
const LIE_RISE = 0.125; // supine body rests this far above the support (MEASURED)
const LIE_PITCH_DEG = -90; // root pitch (about X) that lays the upright body flat, face-up
const POSTURE_LIE_DEG = 30; // |pitch| beyond this reads as "lying"
const SETTLE_MS = 600; // smooth drop / lie-down + pose after ARRIVING at furniture

// Canonical settle poses the engine applies on arrival (guarantees a correct
// posture regardless of what the brain emitted alongside the moveTo).
const SIT_POSE = {
  LeftUpLeg: [90, 0, 0], LeftLeg: [90, 0, 0],
  RightUpLeg: [90, 0, 0], RightLeg: [90, 0, 0],
};
const LIE_POSE = {
  LeftUpLeg: [0, 0, 180], RightUpLeg: [0, 0, 180],
  LeftLeg: [0, 0, 0], RightLeg: [0, 0, 0],
  LeftFoot: [90, 0, 0], RightFoot: [90, 0, 0],
  LeftUpperArm: [0, 0, 70], RightUpperArm: [0, 0, -70],
  LeftForearm: [0, 0, 0], RightForearm: [0, 0, 0],
  Spine: [0, 0, 0], Chest: [0, 0, 0], Neck: [0, 0, 0], Head: [0, 0, 0],
};

// =============================================================================
// PHYSICAL POSTURE + GROUNDING
// =============================================================================
// Every posture obeys classical mechanics: the body's LOWEST contact rests
// EXACTLY on its support surface — never a gap above it (levitation), never below
// it (clipping). The support is the FLOOR (top y=0) by default, or a named
// SURFACE's top when moveTo.target points at one.
//
// GROUNDING MODEL — root.y is derived from the posture + the support top:
//   contact 'feet'   (stand/standOn): root.y = supportTop + FEET_RISE   (feet on top)
//   contact 'pelvis' (sit on a seat): root.y = supportTop + SIT_HIP_ABOVE_SEAT
//                                              - STAND_HIP_Y             (pelvis on seat)
//   contact 'lowest' (everything else): root.y = supportTop + RISE[posture],
//     where RISE = -(lowest body-point world Y measured at root.y=0 for that
//     posture). That makes the lowest point land on supportTop for ANY pose, so
//     it is impossible to float or clip. The RISE values below were MEASURED in
//     the real engine (whole-body AABB min) and verified (lowest≈support,
//     pelvis>support) for the mannequin (the precision reference body).
//
// Body tilt for lying is the root orientation (pitch about X, roll about Z),
// composed in _writeRoot as Ry(face)·Rx(pitch)·Rz(roll) so back/front/side all
// come out horizontal and correctly grounded.

// feet-on-support rise. 0 keeps floor-standing at root.y=0 (the long-tested
// value); the measured sole gap is ~4mm, below visual threshold.
const FEET_RISE = 0;
// Lying rises (root.y above the support top). MEASURED + verified in-engine
// (whole-body AABB min lands on the support). Supine uses LIE_RISE (shared with
// the bed settle, defined above).
const LIE_FRONT_RISE = 0.115; // prone (face down, head turned to the cheek)
const LIE_SIDE_RISE = 0.305; // on the side (curled, rests on the down shoulder/hip)
// Floor-lowered rises (NEGATIVE: the root origin sits below the support plane so
// the folded/kneeling body still rests its lowest contact exactly on the floor).
const SITFLOOR_RISE = -0.37; // cross-legged seat
const KNEEL_RISE = -0.305; // shins/knees on the floor
const CROUCH_RISE = -0.425; // deep squat, feet flat

// |pitch| OR |roll| beyond this reads as "lying" (used for posture state, the
// furniture-soft collision exemption, and serialize()).
const POSTURE_ROLL_DEG = 30;
// root.y at or above this reads as "standing ON an elevated surface" — furniture
// is made non-solid (like sit/lie) so the body rests on top instead of being
// shoved off its footprint. Well above floor-standing (0) + walk bob (~0.035).
const STAND_ON_Y_THRESH = 0.3;

// Prone (face down): knees slightly bent so the pointed feet lift clear (the body
// rests on its torso, not its toes); head turned flat to the side (cheek down).
const LIE_FRONT_POSE = {
  LeftUpLeg: [0, 0, 180], RightUpLeg: [0, 0, 180],
  LeftLeg: [-22, 0, 0], RightLeg: [-22, 0, 0],
  LeftFoot: [90, 0, 0], RightFoot: [90, 0, 0],
  LeftUpperArm: [0, 0, 82], RightUpperArm: [0, 0, -82],
  LeftForearm: [0, 0, 0], RightForearm: [0, 0, 0],
  Spine: [0, 0, 0], Chest: [0, 0, 0], Neck: [0, 90, 0], Head: [0, 90, 0],
};
// On the side: gently curled (fetal-ish), arms resting along the body so nothing
// splays below the down side (rests on the down shoulder/hip).
const LIE_SIDE_POSE = {
  LeftUpLeg: [22, 0, 180], RightUpLeg: [22, 0, 180],
  LeftLeg: [38, 0, 0], RightLeg: [38, 0, 0],
  LeftFoot: [90, 0, 0], RightFoot: [90, 0, 0],
  LeftUpperArm: [0, 0, 82], RightUpperArm: [0, 0, -82],
  LeftForearm: [0, 0, 35], RightForearm: [0, 0, -35],
  Spine: [0, 0, 0], Chest: [0, 0, 0], Neck: [0, 0, 0], Head: [0, 0, 0],
};
// Cross-legged floor sit: thighs flexed DOWN-forward + out, shins folded in,
// slight forward lean. (Grounding is guaranteed by RISE regardless of shape.)
const SIT_FLOOR_POSE = {
  LeftUpLeg: [118, 0, 32], RightUpLeg: [118, 0, -32],
  LeftLeg: [115, 0, 0], RightLeg: [115, 0, 0],
  LeftFoot: [80, 0, 0], RightFoot: [80, 0, 0],
  Spine: [12, 0, 0], Chest: [6, 0, 0],
};
// Kneeling: thighs vertical, knees bent ~90 so the shins fold back onto the floor.
const KNEEL_POSE = {
  LeftUpLeg: [0, 0, 180], RightUpLeg: [0, 0, 180],
  LeftLeg: [-95, 0, 0], RightLeg: [-95, 0, 0],
  LeftFoot: [70, 0, 0], RightFoot: [70, 0, 0],
  Spine: [0, 0, 0], Chest: [0, 0, 0],
};
// Crouch / squat: deep hip + knee flexion, torso leaned forward, feet flat.
const CROUCH_POSE = {
  LeftUpLeg: [115, 12, 0], RightUpLeg: [115, -12, 0],
  LeftLeg: [125, 0, 0], RightLeg: [125, 0, 0],
  LeftFoot: [70, 0, 0], RightFoot: [70, 0, 0],
  Spine: [18, 0, 0], Chest: [10, 0, 0],
};

// The grounding contract for each posture. `pose` is a PARTIAL overlay applied on
// top of REST (so transitions always start clean — no leftover from a prior
// posture); `pitch`/`roll` are the root tilt (deg); `contact` selects the
// grounding rule; `rise` feeds the 'feet'/'lowest' rule; `coarse` is the label
// reported to the brain.
const POSTURE_DEFS = {
  stand: { pose: null, pitch: 0, roll: 0, contact: 'feet', rise: FEET_RISE, coarse: 'standing' },
  standOn: { pose: null, pitch: 0, roll: 0, contact: 'feet', rise: FEET_RISE, coarse: 'standing' },
  sit: { pose: SIT_POSE, pitch: 0, roll: 0, contact: 'pelvis', coarse: 'sitting' },
  sitFloor: { pose: SIT_FLOOR_POSE, pitch: 0, roll: 0, contact: 'lowest', rise: SITFLOOR_RISE, coarse: 'sitting' },
  kneel: { pose: KNEEL_POSE, pitch: 0, roll: 0, contact: 'lowest', rise: KNEEL_RISE, coarse: 'kneeling' },
  crouch: { pose: CROUCH_POSE, pitch: 0, roll: 0, contact: 'lowest', rise: CROUCH_RISE, coarse: 'crouching' },
  lieBack: { pose: LIE_POSE, pitch: LIE_PITCH_DEG, roll: 0, contact: 'lowest', rise: LIE_RISE, coarse: 'lying' },
  lieFront: { pose: LIE_FRONT_POSE, pitch: 90, roll: 0, contact: 'lowest', rise: LIE_FRONT_RISE, coarse: 'lying' },
  lieSide: { pose: LIE_SIDE_POSE, pitch: 0, roll: -90, contact: 'lowest', rise: LIE_SIDE_RISE, coarse: 'lying' },
};

// -----------------------------------------------------------------------------
// scratch math objects (reused every frame to avoid per-frame allocation)
// -----------------------------------------------------------------------------
const _e1 = new THREE.Euler();
const _qa = new THREE.Quaternion();
const _qb = new THREE.Quaternion();
const _qd = new THREE.Quaternion();
const _qt = new THREE.Quaternion();
const _qI = new THREE.Quaternion(); // identity (never mutated)
const _AX = new THREE.Vector3(1, 0, 0);
const _AY = new THREE.Vector3(0, 1, 0);
const _AZ = new THREE.Vector3(0, 0, 1);

// Root-orientation scratch: the whole-body world rotation is composed as
// Ry(faceDeg)·Rx(pitchDeg)·Rz(rollDeg) (yaw, then tilt forward/back, then roll
// onto a side) — see _writeRoot. Kept separate from the limb-overlay scratch.
const _qRoot = new THREE.Quaternion();
const _qRootT = new THREE.Quaternion();

// Body-frame world orientation of the shoulders (Chest is world-aligned at rest,
// shoulders rest at Rz(+/-90)). Used to express an arm swing about the BODY's
// left-right axis even though the arm's local frame is rotated.
const _qPArmL = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 90 * D2R, 'XYZ'));
const _qPArmLInv = _qPArmL.clone().invert();
const _qPArmR = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -90 * D2R, 'XYZ'));
const _qPArmRInv = _qPArmR.clone().invert();

// -----------------------------------------------------------------------------
// small helpers
// -----------------------------------------------------------------------------
const clonePose = (p) => {
  const out = {};
  for (const k of Object.keys(p)) out[k] = p[k].slice();
  return out;
};

const smoothstep = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Interpolate degrees by the shortest path and return a value in (-180,180]. */
function lerpAngleDeg(a, b, t) {
  const d = ((b - a + 540) % 360) - 180;
  return a + d * t;
}

/** Shortest signed difference a->b in degrees, wrapped to (-180,180]. */
function wrap180(deg) {
  return ((deg + 540) % 360) - 180;
}

/** Round to 1 decimal (compact-but-exact storage of an angle/coord). */
const r1 = (n) => Math.round(n * 10) / 10;

/** Largest per-axis wrapped difference (deg) between two euler triples. */
function poseAxisDelta(cur, rest) {
  let m = 0;
  for (let i = 0; i < 3; i++) {
    const d = Math.abs(wrap180((cur[i] || 0) - (rest[i] || 0)));
    if (d > m) m = d;
  }
  return m;
}

/** Move `cur` toward `target` by at most `step` (no overshoot). */
function approach(cur, target, step) {
  if (cur < target) return Math.min(target, cur + step);
  if (cur > target) return Math.max(target, cur - step);
  return cur;
}

/** Walkable bounds = bounding box of the known location coords + a margin. */
function computeBounds(locations) {
  // `|| {}` is defensive only: the sole caller passes this.locations, which the
  // constructor already coerced to an object.
  /* v8 ignore next */
  const keys = Object.keys(locations || {});
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const k of keys) {
    const l = locations[k];
    if (!l) continue;
    if (typeof l.x === 'number') {
      minX = Math.min(minX, l.x);
      maxX = Math.max(maxX, l.x);
    }
    if (typeof l.z === 'number') {
      minZ = Math.min(minZ, l.z);
      maxZ = Math.max(maxZ, l.z);
    }
  }
  if (!Number.isFinite(minX) || !Number.isFinite(minZ)) return { ...DEFAULT_BOUNDS };
  return {
    minX: minX - BOUNDS_MARGIN,
    maxX: maxX + BOUNDS_MARGIN,
    minZ: minZ - BOUNDS_MARGIN,
    maxZ: maxZ + BOUNDS_MARGIN,
  };
}

/**
 * True if a pose reads as "seated" (a thigh flexed forward toward horizontal).
 * Used to harden furniture targeting: when the brain names a generic spot near a
 * seat (e.g. "couch") AND emits a seated pose, we redirect onto the sibling sit
 * anchor so the body lands ON the seat instead of floating at standing height.
 */
function poseLooksSeated(pose) {
  if (!pose) return false;
  for (const name of ['LeftUpLeg', 'RightUpLeg']) {
    const a = pose[name];
    if (Array.isArray(a) && Math.abs(a[0]) >= 45 && Math.abs(a[0]) <= 135) return true;
  }
  return false;
}

/** Normalize a place string for fuzzy matching: split camelCase, drop articles. */
function normalizeTarget(s) {
  return String(s || '')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2') // livingRoom -> "living Room"
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ') // punctuation -> space
    .replace(TARGET_STOPWORDS, ' ') // drop "the", "to", "walk", ...
    .replace(/\s+/g, ' ')
    .trim();
}

function eulerDegToQuat(arr, outQ) {
  _e1.set(arr[0] * D2R, arr[1] * D2R, arr[2] * D2R, 'XYZ');
  return outQ.setFromEuler(_e1);
}

function quatToEulerDeg(q, out3) {
  _e1.setFromQuaternion(q, 'XYZ');
  out3[0] = _e1.x * R2D;
  out3[1] = _e1.y * R2D;
  out3[2] = _e1.z * R2D;
  return out3;
}

/** SLERP two euler(deg) triples by t, writing the result (deg) into `out`. */
function slerpEulerInto(a, b, t, out) {
  eulerDegToQuat(a, _qa);
  eulerDegToQuat(b, _qb);
  _qa.slerp(_qb, t); // THREE picks the shortest arc — gimbal-safe
  quatToEulerDeg(_qa, out);
}

export class PoseEngine {
  constructor(character, locations, opts = {}) {
    this.character = character;
    this.locations = locations || {};
    // Occupiable SURFACES (stand/sit/lie tops) the apartment measured off its
    // meshes. Used to GROUND postures on an elevated support (e.g. standOn the
    // table) and reported to the brain so it knows what it can stand/sit/lie on.
    this.surfaces = Array.isArray(opts.surfaces) ? opts.surfaces : [];

    // --- collision + navigation model -------------------------------------
    // Solid obstacles (walls with doorway gaps + furniture footprints). When the
    // apartment supplies them (opts.colliders) they are DERIVED FROM THE ACTUAL
    // MESHES at runtime, so the colliders can never disagree with what is drawn;
    // otherwise we fall back to the static nav model. The body is a circle
    // (BODY_R) in XZ; an A* grid routes it between rooms THROUGH the doorways and
    // a per-FRAME resolver keeps it from ever ENDING a frame inside a collider —
    // no matter which motion source (path-follow, root tween, or sequence root)
    // moved it. If no collider data is available we fall back to a bounds clamp.
    const cols = Array.isArray(opts.colliders) ? opts.colliders : APT_COLLIDERS;
    const bounds = opts.bounds || APT_BOUNDS;
    this._colliders = Array.isArray(cols) ? cols : [];
    this._walls = this._colliders.filter((c) => c.type === 'wall');
    this._furniture = this._colliders.filter((c) => c.type !== 'wall');
    // The same obstacles, ordered furniture-FIRST / walls-LAST. The per-frame
    // resolver settles the LAST collider last, so WALLS win: furniture can never
    // shove the body THROUGH a wall.
    this._collidersWallsLast = [...this._furniture, ...this._walls];
    // True while the body is walking OUT of a piece of furniture it was resting on
    // (e.g. just stood up from a chair): until it clears that footprint we only
    // hard-resolve against WALLS, so it slides out smoothly instead of popping.
    this._exitingFurniture = false;
    // True while a deliberate settle (sit/lie) is moving the body ONTO a piece of
    // furniture: furniture is non-solid for that move (walls stay hard) so the
    // body can reach the seat/mattress instead of being blocked at its edge.
    this._settling = false;
    this._nav =
      this._colliders.length && bounds
        ? new NavGrid(this._colliders, bounds, { cellSize: NAV_CELL, radius: BODY_R })
        : null;
    // Hard floor limits (shrunk by the body radius) used as a final clamp.
    this._bounds = bounds
      ? {
          minX: bounds.minX + BODY_R,
          maxX: bounds.maxX - BODY_R,
          minZ: bounds.minZ + BODY_R,
          maxZ: bounds.maxZ - BODY_R,
        }
      : computeBounds(this.locations);

    this.currentPose = clonePose(REST_POSE);
    this.targetPose = clonePose(REST_POSE);
    this._startPose = clonePose(REST_POSE);
    this._outPose = clonePose(REST_POSE); // base + overlays, written to the rig

    this._poseDuration = 0; // ms
    this._poseElapsed = 0; // ms

    // Root transform (world placement of the whole character). `pitchDeg` (about
    // X) and `rollDeg` (about Z) tilt the body for lying down (back/front/side);
    // both stay 0 for standing/sitting/walking. `y` is GROUNDED per posture so the
    // body always rests on its support.
    this.root = { x: 0, y: 0, z: 0, faceDeg: 0, pitchDeg: 0, rollDeg: 0 };
    // Anti-tunnel bookkeeping for the per-frame constraint. `_prev*` is the body's
    // last COMMITTED (collision-resolved) XZ; `_prevDesired*` is the motion
    // source's last RAW target XZ. The constraint advances the committed position
    // by the INTENDED per-frame delta (raw-now minus raw-prev) and sweeps it, so a
    // tween that is blocked by a wall can't "run away" and tunnel/teleport through.
    this._prevX = 0;
    this._prevZ = 0;
    this._prevDesiredX = 0;
    this._prevDesiredZ = 0;
    this._startRoot = { ...this.root };
    this._targetRoot = { ...this.root };
    this._rootDuration = 0;
    this._rootElapsed = 0;

    // Locomotion.
    this._walking = false;
    this._walkTarget = null; // { x, z, faceDeg? } — final destination + facing
    this._walkPath = null; // [{x,z}, ...] planned route (avoids colliders)
    this._walkIndex = 0; // index of the next waypoint to head for
    this._walkElapsed = 0; // ms spent on the current walk (watchdog)
    this._walkMaxMs = 0; // ms budget for the current walk (watchdog)
    // A move requested while seated/lying stands the body up first, then runs
    // this deferred move (the posture state-machine: sit/lie -> stand -> walk).
    this._pendingMove = null; // { moveTo, settle, arrival } | null
    // Root/pose to apply ON ARRIVAL of a walk (e.g. drop onto a seat, lie on a
    // bed). Lets `moveTo` + a settle coexist: walk there first, then settle.
    this._arrival = null; // { root?, pose?, duration } | null
    this._walkPhase = 0; // radians, advanced by distance traveled
    this._walkBlend = 0; // 0..1 ease the cycle in/out

    // lookAt.
    this._lookAt = null; // [x,y,z] world point
    this._lookBlend = 0; // 0..1

    // Idle life.
    this._idleBlend = 0; // 0..1
    this._idleClock = 0; // seconds

    // Sequence playback.
    this._seq = null;

    this._lastSay = '';
    // Short memory of WHAT IT'S DOING for the brain's state summary: a descriptor
    // of the last applied action ("posing", "walking to kitchen", a `say`, …) and
    // the last named move target (so a walk reports "walking to <place>").
    this._currentAction = '';
    this._lastMoveTarget = null;
    // The canonical posture the body is currently IN (one of protocol POSTURES),
    // or null when it's in an ad-hoc pose. Drives the state summary + persistence
    // so a reload (and the brain) knows e.g. "lying on the floor" vs "kneeling".
    this._posture = null;

    // Push the initial rest pose to the rig.
    this._composeAndWrite();
    this._writeRoot();
  }

  // ---------------------------------------------------------------------------
  // apply
  // ---------------------------------------------------------------------------
  /** @param {object} rawAction */
  apply(rawAction) {
    try {
      const action = normalizeAction(rawAction);
      if (typeof action.say === 'string') this._lastSay = action.say;

      // `|| DEFAULT` is defensive only: normalizeAction always returns a
      // durationMs clamped to at least MIN_DURATION_MS.
      /* v8 ignore next */
      const duration = action.durationMs || DEFAULT_DURATION_MS;

      // Posture at the START of this command. Used to keep the per-frame collision
      // constraint from shoving the body off a seat/bed/elevated surface when it
      // rises IN PLACE (without walking) — we treat that rise as "exiting furniture".
      const wasSeated = this._isSeatedRoot();
      const wasLying = this._isLyingRoot();
      const wasElevated = this._isElevatedRoot();

      // Resolve a settle = the {root, pose, ...} that GROUNDS the body when it
      // lands. A `posture` request grounds against its support (a named SURFACE via
      // moveTo.target, else the floor); otherwise a moveTo onto a sit/lie anchor
      // keeps the legacy furniture settle. Either way the grounded height + tilt +
      // pose is applied ON ARRIVAL when walking (never in place — that is what made
      // the body "sit/stand in the air"), or in place when there is no moveTo.
      let settle = null;
      if (action.posture) settle = this._postureSettle(action.posture, action.moveTo);
      else if (action.moveTo) settle = this._furnitureSettle(action.moveTo, action.pose);

      // STATE MEMORY: remember a short descriptor of what we're now doing so the
      // brain can reason about "do that again" / continue from here. getStateSummary
      // overlays the LIVE posture (sitting/lying/walking) on top of this descriptor.
      this._lastMoveTarget =
        action.moveTo && typeof action.moveTo.target === 'string' ? action.moveTo.target : null;
      this._currentAction = this._describeAction(action, !!settle);

      // A sequence takes over pose control while it plays.
      if (action.sequence) {
        this._startSequence(action.sequence, duration);
      } else if (action.pose && !settle) {
        this._seq = null;
        this._startPose = clonePose(this.currentPose);
        // Partial-pose merge: only retarget the named joints; everything else
        // keeps its current target and simply holds.
        for (const name of Object.keys(action.pose)) {
          this.targetPose[name] = action.pose[name].slice();
        }
        this._poseDuration = duration;
        this._poseElapsed = 0;
      } else if (settle) {
        // Pose is deferred to arrival (see _arrival below); stop any sequence.
        this._seq = null;
      }

      // moveTo + root + pose now COEXIST. With a moveTo we walk first and stash an
      // arrival transform/pose; a bare posture/root (no moveTo) tweens in place.
      this._arrival = null;
      this._pendingMove = null; // a fresh command cancels any deferred move
      this._settling = false; // ...and cancels any in-progress furniture settle
      const wasResting = wasSeated || wasLying || wasElevated;

      if (action.moveTo) {
        // Build the ON-ARRIVAL transform/pose (ground onto the support, or carry an
        // explicit root through to the destination) up front.
        const ar = {
          duration: SETTLE_MS,
          settle: !!settle,
          posture: action.posture || (settle ? settle.posture : null),
        };
        if (settle) {
          ar.root = { ...settle.root };
          // Engine settle pose wins for correctness; let the brain add extras.
          ar.pose = { ...settle.pose, ...(action.pose || {}) };
        }
        if (action.root) {
          // An explicit root rides along to arrival (e.g. x/z/faceDeg). But the
          // ENGINE owns the grounded height + tilt, so when settling we re-assert
          // the support's y + pitch + roll — an emitted root can never float/clip.
          ar.root = { ...(ar.root || {}), ...action.root };
          if (settle) {
            ar.root.y = settle.root.y;
            ar.root.pitchDeg = settle.root.pitchDeg;
            ar.root.rollDeg = settle.root.rollDeg;
          }
        }
        if (ar.root && typeof ar.root.pitchDeg !== 'number') ar.root.pitchDeg = 0;
        if (ar.root && typeof ar.root.rollDeg !== 'number') ar.root.rollDeg = 0;
        const arrival = ar.root || ar.pose ? ar : null;

        // The settled posture is set ON ARRIVAL; during the walk the live posture
        // is "walking", so clear the memory now (no stale settled posture).
        this._posture = null;

        // POSTURE STATE-MACHINE: never translate while seated / lying / on a raised
        // surface. If a move is requested in those postures, rise to standing on the
        // FLOOR first (root.y->0, pitch/roll->0, body->rest), then defer the walk.
        if (wasResting) {
          this._pendingMove = { moveTo: action.moveTo, settle: settle || null, arrival };
          this._beginStandUp(STANDUP_MS);
        } else {
          this._arrival = arrival; // set BEFORE beginMove (already-there reads it)
          this._beginMove(action.moveTo, settle || null);
        }
      } else if (settle) {
        // Posture WITHOUT a moveTo: GROUND it in place (on the floor) right here —
        // grounded height + tilt + pose, keeping the current x/z.
        this._applyPostureInPlace(settle, duration, action, wasResting);
        this._posture = settle.posture;
      } else if (action.root) {
        this._walking = false;
        this._walkTarget = null;
        this._startRoot = { ...this.root };
        const target = { ...this.root, ...action.root };
        // Pitch/roll only leave 0 when lying. An explicit root that doesn't ask for
        // a tilt returns the body upright — so "get up" un-lies the body.
        // NOTE: normalizeAction strips pitchDeg/rollDeg from root, so both guards
        // are always taken today; the false arms exist for future raw-tilt support.
        /* v8 ignore next */
        if (typeof action.root.pitchDeg !== 'number') target.pitchDeg = 0;
        /* v8 ignore next */
        if (typeof action.root.rollDeg !== 'number') target.rollDeg = 0;
        this._targetRoot = target;
        this._rootDuration = duration;
        this._rootElapsed = 0;
        // An ad-hoc root move that ends upright clears the named-posture memory;
        // one that keeps a tilt (manual lie) leaves it as-is. (With pitch/roll
        // normalized away above, the condition currently always holds.)
        /* v8 ignore next 6 */
        if (
          Math.abs(target.pitchDeg || 0) <= POSTURE_LIE_DEG &&
          Math.abs(target.rollDeg || 0) <= POSTURE_ROLL_DEG
        ) {
          this._posture = null;
        }
        // Rising IN PLACE (not walking) from a seat/bed/surface: keep furniture
        // non-solid until the body later steps clear, so the rising body is never
        // shoved sideways out of what it rested on (walls stay hard).
        const standingUp =
          wasResting &&
          (target.y || 0) > SIT_Y_THRESH &&
          (target.y || 0) < STAND_ON_Y_THRESH &&
          Math.abs(target.pitchDeg || 0) <= POSTURE_LIE_DEG &&
          Math.abs(target.rollDeg || 0) <= POSTURE_ROLL_DEG;
        if (standingUp && !this._clearOfFurniture(target.x, target.z)) {
          this._exitingFurniture = true;
        }
      }

      // lookAt: store the world-space target; aiming is applied as an additive
      // bias in update(). An empty/!lookAt action leaves the previous one as-is.
      if (action.lookAt) this._lookAt = action.lookAt.slice();

      return action;
    } catch {
      // apply() must never throw.
      return { durationMs: DEFAULT_DURATION_MS };
    }
  }

  /**
   * If `moveTo.target` resolves to a furniture interaction anchor, return the
   * transform + pose to apply ON ARRIVAL so the body sits on / lies on it.
   * @param {object} moveTo  the action's moveTo
   * @param {object} [pose]  the action's pose (used to detect a seated intent)
   * @returns {{root:{y:number,faceDeg:number,pitchDeg:number}, pose:object}|null}
   */
  _furnitureSettle(moveTo, pose) {
    if (!moveTo || !moveTo.target) return null;
    let loc = this._resolveTarget(moveTo.target);
    if (!loc) return null;

    // Fuzzy-seat hardening: the brain may name a generic spot beside a seat
    // ("couch") rather than the seat anchor ("couchSeat"). When it ALSO emits a
    // seated pose, redirect onto the sibling sit anchor so the body lands ON the
    // seat instead of floating ("sits in the air"). Lying is intentionally left
    // to the explicit bed anchor — a lie pose isn't reliably distinguishable
    // from an ordinary pose, and "sit on the bed" must not become "lie down".
    if (loc.kind !== 'sit' && loc.kind !== 'lie' && poseLooksSeated(pose)) {
      const seat = this._sitAnchorFor(moveTo.target);
      if (seat) loc = seat;
    }

    const face = typeof loc.faceDeg === 'number' ? loc.faceDeg : this.root.faceDeg;

    if (loc.kind === 'sit' && typeof loc.seatHeight === 'number') {
      // Drop the pelvis onto the seat top (slightly above it), legs flexed 90/90.
      // x/z ride along so a redirected/fuzzy target still walks ONTO the seat.
      return {
        root: { x: loc.x, z: loc.z, y: loc.seatHeight - STAND_HIP_Y + SIT_HIP_ABOVE_SEAT, faceDeg: face, pitchDeg: 0, rollDeg: 0 },
        pose: SIT_POSE,
        kind: 'sit',
        approach: APPROACH_DIST,
        posture: 'sit',
      };
    }
    if (loc.kind === 'lie' && typeof loc.lieHeight === 'number') {
      // Lay the whole body flat (pitch -90) resting on top of the mattress.
      return {
        root: { x: loc.x, z: loc.z, y: loc.lieHeight + LIE_RISE, faceDeg: face, pitchDeg: LIE_PITCH_DEG, rollDeg: 0 },
        pose: LIE_POSE,
        kind: 'lie',
        approach: APPROACH_DIST,
        posture: 'lieBack',
      };
    }
    return null;
  }

  // ---------------------------------------------------------------------------
  // posture grounding
  // ---------------------------------------------------------------------------
  /**
   * Build the GROUNDED settle for a `posture`: the root transform (x/z + grounded
   * y + tilt) and the pose. The SUPPORT is the FLOOR by default, or a SURFACE when
   * `moveTo.target` names one (then the body grounds on that surface's top). The
   * returned shape matches _furnitureSettle so the same walk/arrival/in-place
   * machinery applies it (never floating, never clipping). Returns null for an
   * unknown posture.
   * @param {string} posture  one of protocol POSTURES
   * @param {object|null} moveTo  the action's moveTo (may name a surface)
   */
  _postureSettle(posture, moveTo) {
    const def = POSTURE_DEFS[posture];
    if (!def) return null;

    // SUPPORT: a named surface (its measured top) or the floor (top y=0).
    let surf = null;
    if (moveTo && moveTo.target) surf = this._resolveSurface(moveTo.target);
    const supportTop = surf ? surf.topHeight : 0;
    const onSurface = !!surf;

    const y = this._groundRootY(def, supportTop);

    // Where the body ends up in XZ + which way it faces:
    //  - on a surface: the surface center + its facing (walk up, then step onto it)
    //  - on the floor via a named place / coords: that destination
    //  - on the floor in place (no moveTo): the current spot + current facing
    let x = this.root.x;
    let z = this.root.z;
    let faceDeg = this.root.faceDeg;
    if (onSurface) {
      x = surf.x;
      z = surf.z;
      if (typeof surf.faceDeg === 'number') faceDeg = surf.faceDeg;
    } else if (moveTo) {
      const dest = this._resolveMoveDest(moveTo);
      x = dest.x;
      z = dest.z;
      if (typeof dest.faceDeg === 'number') faceDeg = dest.faceDeg;
      if (typeof moveTo.faceDeg === 'number') faceDeg = moveTo.faceDeg;
    }

    // Pose = REST (clean base so any prior posture clears) + the posture overlay.
    const pose = clonePose(REST_POSE);
    if (def.pose) for (const n of Object.keys(def.pose)) pose[n] = def.pose[n].slice();

    return {
      root: { x, z, y, faceDeg, pitchDeg: def.pitch, rollDeg: def.roll },
      pose,
      kind: onSurface ? surf.kind : 'floor',
      surface: onSurface ? surf.name : null,
      // Walk up to (and stop just OFF) an elevated/seat surface, then step on; a
      // floor posture is grounded right at the destination (no off-approach).
      approach: onSurface ? APPROACH_DIST : 0,
      posture,
    };
  }

  /**
   * GROUNDING: the root.y that makes a posture's lowest contact rest exactly on
   * its support top. `feet` -> feet on top; `pelvis` -> pelvis on a seat; `lowest`
   * -> the posture's measured RISE lands its lowest body point on the support.
   */
  _groundRootY(def, supportTop) {
    if (def.contact === 'pelvis') return supportTop + SIT_HIP_ABOVE_SEAT - STAND_HIP_Y;
    return supportTop + (def.rise || 0);
  }

  /** Fuzzy-resolve a moveTo target string to one of the occupiable surfaces. */
  _resolveSurface(targetStr) {
    if (!this.surfaces || !this.surfaces.length) return null;
    const want = normalizeTarget(targetStr);
    if (!want) return null;
    let best = null;
    for (const s of this.surfaces) {
      const norm = normalizeTarget(s.name);
      if (!norm) continue;
      if (norm === want) return s; // exact normalized match wins outright
      if (want.includes(norm) || norm.includes(want)) {
        if (!best || norm.length > best.norm.length) best = { s, norm };
      }
    }
    return best ? best.s : null;
  }

  /**
   * Apply a posture IN PLACE (no walk): tween the body to the grounded height +
   * tilt + pose while keeping the current x/z. Furniture is non-solid during the
   * transition (walls stay hard); rising to an upright posture inside a footprint
   * is treated as exiting furniture so the body eases out cleanly.
   */
  _applyPostureInPlace(settle, duration, action, wasResting) {
    this._seq = null;
    this._walking = false;
    this._walkTarget = null;
    this._walkPath = null;

    // Pose: reset to REST (so a prior posture fully clears), then overlay the
    // posture pose + any brain extras. Tween from the current pose.
    this._startPose = clonePose(this.currentPose);
    this.targetPose = clonePose(REST_POSE);
    const pose = { ...settle.pose, ...(action.pose || {}) };
    for (const name of Object.keys(pose)) this.targetPose[name] = pose[name].slice();
    this._poseDuration = Math.max(1, duration);
    this._poseElapsed = 0;

    // Root: keep x/z (in place); set the GROUNDED y + tilt + facing.
    const r = settle.root;
    this._startRoot = { ...this.root };
    this._targetRoot = {
      ...this.root,
      y: r.y,
      pitchDeg: r.pitchDeg,
      rollDeg: r.rollDeg,
      faceDeg: typeof r.faceDeg === 'number' ? r.faceDeg : this.root.faceDeg,
    };
    this._rootDuration = Math.max(1, duration);
    this._rootElapsed = 0;

    // Becoming upright (stand) vs settling low/onto something governs collision:
    // an upright rise inside a footprint exits furniture; anything else keeps
    // furniture soft until the settle finishes.
    const becomingUpright =
      (r.y || 0) > SIT_Y_THRESH &&
      (r.y || 0) < STAND_ON_Y_THRESH &&
      Math.abs(r.pitchDeg || 0) <= POSTURE_LIE_DEG &&
      Math.abs(r.rollDeg || 0) <= POSTURE_ROLL_DEG;
    if (becomingUpright) {
      this._settling = false;
      this._exitingFurniture = wasResting && !this._clearOfFurniture(this.root.x, this.root.z);
    } else {
      this._settling = true;
    }
  }

  /** True if the body's root reads as seated (pelvis dropped onto a seat). */
  _isSeatedRoot() {
    return (this.root.y || 0) <= SIT_Y_THRESH;
  }

  /** True if the body is laid down (tilted on its back / front / side). */
  _isLyingRoot() {
    return (
      Math.abs(this.root.pitchDeg || 0) > POSTURE_LIE_DEG ||
      Math.abs(this.root.rollDeg || 0) > POSTURE_ROLL_DEG
    );
  }

  /** True if the body is standing ON a raised surface (root lifted well above 0). */
  _isElevatedRoot() {
    return (this.root.y || 0) >= STAND_ON_Y_THRESH;
  }

  /**
   * Find a SIT anchor whose (fuzzy) name relates to `targetStr` — e.g.
   * "couch" -> "couchSeat", "the dining table" -> "diningChair". Returns the
   * longest-name match (most specific) or null. Only considers real sit anchors.
   */
  _sitAnchorFor(targetStr) {
    const want = normalizeTarget(targetStr);
    if (!want) return null;
    let best = null;
    for (const key of Object.keys(this.locations)) {
      const loc = this.locations[key];
      if (!loc || loc.kind !== 'sit' || typeof loc.seatHeight !== 'number') continue;
      const norm = normalizeTarget(key);
      if (!norm) continue;
      if (norm === want || norm.includes(want) || want.includes(norm)) {
        if (!best || norm.length > best.norm.length) best = { loc, norm };
      }
    }
    return best ? best.loc : null;
  }

  /**
   * Plan and start a walk toward `moveTo` (or a furniture `settle`). Computes a
   * collision-free PATH (routing through doorways) and walks it segment by
   * segment. Stand-up is handled by the caller (posture state-machine) so this is
   * only ever entered upright.
   * @param {object} moveTo  raw moveTo { target?, x?, z?, faceDeg? }
   * @param {object|null} settle  furniture settle { root, pose } | null
   */
  _beginMove(moveTo, settle) {
    // Belt-and-braces: never start a walk laid flat, rolled, or dropped/raised.
    this.root.pitchDeg = 0;
    this.root.rollDeg = 0;
    if (this.root.y < 0 || this.root.y >= STAND_ON_Y_THRESH) this.root.y = 0;

    // Resolve where to walk TO + the facing to settle on.
    let goalX;
    let goalZ;
    let faceDeg;
    if (settle && settle.root) {
      // Walk to a clear point just OFF the support (along its facing); the arrival
      // tween then settles the body ONTO it. Stopping adjacent keeps the approach
      // collision-free, while the deliberate settle is allowed onto the furniture.
      // A floor posture uses approach 0 (grounded right at the destination).
      const seat = settle.root;
      const approach = typeof settle.approach === 'number' ? settle.approach : APPROACH_DIST;
      faceDeg = typeof seat.faceDeg === 'number' ? seat.faceDeg : this.root.faceDeg;
      const fr = faceDeg * D2R; // 0deg=+Z, 90deg=+X
      goalX = seat.x + Math.sin(fr) * approach;
      goalZ = seat.z + Math.cos(fr) * approach;
    } else {
      const dest = this._resolveMoveDest(moveTo);
      goalX = dest.x;
      goalZ = dest.z;
      faceDeg = dest.faceDeg;
      if (moveTo && typeof moveTo.faceDeg === 'number') faceDeg = moveTo.faceDeg; // per-request facing wins
    }

    const path = this._planPathTo(goalX, goalZ);
    const last = path[path.length - 1];

    // If we begin a walk standing inside a furniture footprint (e.g. just rose
    // from a chair/bed), let the first steps carry us out before hard-resolving
    // furniture again (walls stay hard the whole time).
    this._exitingFurniture = !this._clearOfFurniture(this.root.x, this.root.z);

    this._walkPath = path;
    // Skip a leading waypoint that is essentially where we already stand.
    this._walkIndex =
      path.length > 1 && Math.hypot(path[0].x - this.root.x, path[0].z - this.root.z) < 1e-4 ? 1 : 0;
    this._walkTarget = { x: last.x, z: last.z, faceDeg };
    this._walkElapsed = 0;

    // Watchdog budget proportional to the planned path length.
    let len = 0;
    for (let i = 1; i < path.length; i++) {
      len += Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z);
    }
    this._walkMaxMs = Math.min(
      WALK_TIME_MAX_MS,
      (len / WALK_SPEED) * 1000 * WALK_TIME_SLACK + WALK_TIME_BASE_MS
    );

    // Already at / next to the destination: skip the walk, go straight to the
    // arrival behaviour (turn-to-face / settle). _arrival is set by the caller
    // BEFORE this runs, so a "sit where I stand" still settles correctly.
    const distToGoal = Math.hypot(last.x - this.root.x, last.z - this.root.z);
    if (len < ARRIVE_EPS && distToGoal < ARRIVE_EPS) {
      this._walking = false;
      this._walkPath = null;
      this._arrive(faceDeg);
      return;
    }
    this._walking = true;
  }

  /** Resolve a moveTo to a world destination {x,z,faceDeg?} (named/coords/forward). */
  _resolveMoveDest(moveTo) {
    const mv = moveTo || {};
    // 1) Named destination — fuzzy-resolved against the location keys, so
    //    "the kitchen" / "Kitchen" / "kitchen counter" all reach `kitchen`.
    if (mv.target) {
      const loc = this._resolveTarget(mv.target);
      if (loc) return { x: loc.x, z: loc.z, faceDeg: loc.faceDeg };
    }
    // 2) Explicit coordinates (also how a bare "walk forward" arrives).
    if (typeof mv.x === 'number' || typeof mv.z === 'number') {
      return { x: mv.x ?? this.root.x, z: mv.z ?? this.root.z, faceDeg: mv.faceDeg };
    }
    // 3) Last resort: a short step forward in the CURRENT heading, so a "walk"
    //    with an unknown place and no coordinates still actually MOVES.
    const f = this.root.faceDeg * D2R; // 0deg=+Z, 90deg=+X
    return {
      x: this.root.x + Math.sin(f) * FORWARD_STEP,
      z: this.root.z + Math.cos(f) * FORWARD_STEP,
      faceDeg: mv.faceDeg,
    };
  }

  /**
   * Compute a collision-free route from the current position to (gx,gz). Uses the
   * nav grid's A* (which routes through doorways and snaps an in-furniture goal to
   * the nearest clear adjacent cell). Falls back to a clamped straight segment if
   * there is no nav model. Always returns at least [start, goal].
   */
  _planPathTo(gx, gz) {
    if (this._nav) {
      const res = this._nav.findPath(this.root.x, this.root.z, gx, gz);
      if (res && res.points && res.points.length >= 1) {
        return res.points.length >= 2 ? res.points : [{ x: this.root.x, z: this.root.z }, res.points[0]];
      }
    }
    const c = this._clampToBounds(gx, gz);
    return [{ x: this.root.x, z: this.root.z }, { x: c.x, z: c.z }];
  }

  /**
   * Posture transition: rise from sitting/lying to standing IN PLACE. Resets
   * root.y->0 and pitch->0 and brings the body back to REST — without translating
   * (we never slide around while seated/lying). The deferred walk then begins once
   * upright, and its first steps smoothly carry the body out of the furniture it
   * was resting on (see the "exiting furniture" handling in _updateRoot).
   */
  _beginStandUp(durationMs) {
    this._seq = null;
    this._walking = false;
    this._walkPath = null;
    this._walkIndex = 0;
    // Rising from a seat/bed (the body is inside that footprint). Treat it as
    // exiting furniture so the per-frame constraint won't shove it while it rises;
    // the deferred walk then carries it out and re-arms furniture once clear.
    this._settling = false;
    this._exitingFurniture = !this._clearOfFurniture(this.root.x, this.root.z);

    this._startRoot = { ...this.root };
    // x/z unchanged: no slide. Drop/rise to floor height + upright (no tilt).
    this._targetRoot = { ...this.root, y: 0, pitchDeg: 0, rollDeg: 0 };
    this._rootDuration = Math.max(1, durationMs);
    this._rootElapsed = 0;

    // Un-sit / un-lie the limbs: tween the whole body back to REST as we rise.
    this._startPose = clonePose(this.currentPose);
    this.targetPose = clonePose(REST_POSE);
    this._poseDuration = Math.max(1, durationMs);
    this._poseElapsed = 0;
  }

  /** True if a body-sized circle at (x,z) penetrates any FURNITURE footprint. */
  _clearOfFurniture(x, z) {
    const f = this._furniture;
    for (let i = 0; i < f.length; i++) {
      const c = f[i];
      const cx = clamp(x, c.minX, c.maxX);
      const cz = clamp(z, c.minZ, c.maxZ);
      const dx = x - cx;
      const dz = z - cz;
      if (dx * dx + dz * dz < BODY_R * BODY_R) return false;
    }
    return true;
  }

  /** Begin the deferred move once a stand-up transition has completed. */
  _maybeStartPending() {
    if (!this._pendingMove) return;
    const pm = this._pendingMove;
    this._pendingMove = null;
    this._arrival = pm.arrival || null; // set BEFORE beginMove (already-there reads it)
    this._beginMove(pm.moveTo, pm.settle);
  }

  /**
   * Resolve a (possibly messy) destination string to a location {x,z,faceDeg}.
   * Tries: exact normalized key, then substring containment (longest wins),
   * then word-overlap. Returns null only when nothing plausibly matches.
   */
  _resolveTarget(targetStr) {
    const keys = Object.keys(this.locations);
    if (!keys.length) return null;
    const want = normalizeTarget(targetStr);
    if (!want) return null;

    const normKeys = keys.map((key) => ({ key, norm: normalizeTarget(key) }));

    // 1) exact normalized match.
    for (const nk of normKeys) if (nk.norm && nk.norm === want) return this.locations[nk.key];

    // 2) containment either direction; prefer the longest matching key name.
    let best = null;
    for (const nk of normKeys) {
      if (!nk.norm) continue;
      if (want.includes(nk.norm) || nk.norm.includes(want)) {
        if (!best || nk.norm.length > best.norm.length) best = nk;
      }
    }
    if (best) return this.locations[best.key];

    // 3) word overlap: the key sharing the most words with `want` wins.
    const wantToks = new Set(want.split(' ').filter(Boolean));
    let bestScore = 0;
    let bestKey = null;
    for (const nk of normKeys) {
      let score = 0;
      for (const tok of nk.norm.split(' ')) if (tok && wantToks.has(tok)) score++;
      if (score > bestScore) {
        bestScore = score;
        bestKey = nk.key;
      }
    }
    return bestScore > 0 ? this.locations[bestKey] : null;
  }

  /** Keep a destination inside the walkable bounds. */
  _clampToBounds(x, z) {
    const b = this._bounds;
    return { x: clamp(x, b.minX, b.maxX), z: clamp(z, b.minZ, b.maxZ) };
  }

  _startSequence(sequence, duration) {
    const frames = sequence.frames.slice().sort((a, b) => a.t - b.t);
    this._seq = {
      frames,
      duration,
      loop: sequence.loop,
      index: -1,
      loopsDone: 0,
    };
    this._enterSeqSegment(0, true);
  }

  _enterSeqSegment(index, fromCurrent) {
    const seq = this._seq;
    if (!seq) return;
    const frame = seq.frames[index];
    if (!frame) return;

    const prevT = fromCurrent ? 0 : seq.frames[index - 1]?.t ?? 0;
    const segMs = Math.max(1, (frame.t - prevT) * seq.duration);

    this._startPose = clonePose(this.currentPose);
    if (frame.pose) {
      for (const name of Object.keys(frame.pose)) this.targetPose[name] = frame.pose[name].slice();
    }
    this._poseDuration = segMs;
    this._poseElapsed = 0;
    seq.index = index;

    if (frame.root) {
      this._walking = false;
      this._walkTarget = null;
      this._startRoot = { ...this.root };
      this._targetRoot = { ...this.root, ...frame.root };
      this._rootDuration = segMs;
      this._rootElapsed = 0;
    }
  }

  // ---------------------------------------------------------------------------
  // update
  // ---------------------------------------------------------------------------
  /** @param {number} dt seconds */
  update(dt) {
    try {
      if (!(dt > 0)) dt = 0; // guard NaN / negative dt
      const dtMs = dt * 1000;

      this._updatePose(dtMs);
      this._updateSequence(dtMs);
      this._updateRoot(dt, dtMs);
      // GLOBAL per-frame safety net: AFTER every motion source has set the root
      // (path-follow, root tween, OR sequence root), clamp the FINAL position out
      // of every collider and back onto the walkable floor. This is what
      // guarantees the body can never END a frame inside a wall/object — no matter
      // how it tried to move (this is the fix for root/sequence translations that
      // previously bypassed the locomotion-only collision check).
      this._constrainRoot();
      this._updateBlends(dt);

      this._composeAndWrite();
      this._writeRoot();
    } catch {
      // update() must never throw.
    }
  }

  // Base pose interpolation: SLERP each joint from its start to its target by an
  // eased, ABSOLUTE t (recomputed from fixed endpoints each frame, so there is
  // no drift). Iterates every target joint to preserve partial-pose merging.
  _updatePose(dtMs) {
    if (this._poseElapsed >= this._poseDuration) return;
    this._poseElapsed = Math.min(this._poseDuration, this._poseElapsed + dtMs);
    const t = this._poseDuration > 0 ? this._poseElapsed / this._poseDuration : 1;
    const e = smoothstep(t);

    const cur = this.currentPose;
    const st = this._startPose;
    const tg = this.targetPose;
    for (const name in tg) {
      const a = st[name] || tg[name];
      const b = tg[name];
      let outArr = cur[name];
      if (!outArr) outArr = cur[name] = [0, 0, 0];
      if (e >= 1) {
        outArr[0] = b[0];
        outArr[1] = b[1];
        outArr[2] = b[2];
        continue;
      }
      slerpEulerInto(a, b, e, outArr);
    }
  }

  _updateSequence(_dtMs) {
    const seq = this._seq;
    if (!seq) return;
    if (this._poseElapsed < this._poseDuration) return; // current segment tweening

    const nextIndex = seq.index + 1;
    if (nextIndex < seq.frames.length) {
      this._enterSeqSegment(nextIndex, false);
      return;
    }

    const loopForever = seq.loop === true;
    const loopN = typeof seq.loop === 'number' ? seq.loop : 0;
    seq.loopsDone += 1;
    if (loopForever || seq.loopsDone < loopN) {
      this._enterSeqSegment(0, true);
    } else {
      this._seq = null; // done; hold last pose
    }
  }

  _updateRoot(dt, dtMs) {
    // ---- locomotion: follow the planned path, sliding off any collider --------
    if (this._walking && this._walkPath) {
      this._walkElapsed += dtMs;

      const prevX = this.root.x;
      const prevZ = this.root.z;
      let x = prevX;
      let z = prevZ;

      // Spend this frame's travel budget across as many waypoints as it reaches.
      let remaining = WALK_SPEED * dt;
      while (remaining > 1e-6 && this._walkIndex < this._walkPath.length) {
        const wp = this._walkPath[this._walkIndex];
        const dx = wp.x - x;
        const dz = wp.z - z;
        const d = Math.hypot(dx, dz);
        if (d <= remaining) {
          x = wp.x;
          z = wp.z;
          remaining -= d;
          this._walkIndex += 1;
        } else {
          x += (dx / d) * remaining;
          z += (dz / d) * remaining;
          remaining = 0;
        }
      }

      // Safety net even with a planned path: never let the circle enter a collider
      // (slide along it), and keep it on the walkable floor. Walls are ALWAYS hard;
      // furniture is hard too except briefly while exiting a piece we rose from.
      let res;
      if (this._exitingFurniture) {
        res = resolveCollision(x, z, this._walls, BODY_R);
        if (this._clearOfFurniture(res.x, res.z)) this._exitingFurniture = false;
      } else {
        res = resolveCollision(x, z, this._colliders, BODY_R);
      }
      x = clamp(res.x, this._bounds.minX, this._bounds.maxX);
      z = clamp(res.z, this._bounds.minZ, this._bounds.maxZ);
      this.root.x = x;
      this.root.z = z;

      // Advance the gait phase by the ACTUAL ground distance so feet don't skate.
      const moved = Math.hypot(x - prevX, z - prevZ);
      this._walkPhase = (this._walkPhase + (moved / STRIDE_LENGTH) * (2 * Math.PI)) % (2 * Math.PI);

      // Face the direction actually traveled (0deg = +Z, 90deg = +X).
      if (moved > 1e-5) {
        const travelDeg = Math.atan2(x - prevX, z - prevZ) * R2D;
        this.root.faceDeg = lerpAngleDeg(this.root.faceDeg, travelDeg, Math.min(1, dt * TURN_RATE));
      }

      const last = this._walkPath[this._walkPath.length - 1];
      const distToLast = Math.hypot(last.x - x, last.z - z);
      const done = this._walkIndex >= this._walkPath.length && distToLast <= ARRIVE_EPS;
      const stuck = this._walkElapsed >= this._walkMaxMs;
      if (done) {
        this._arrive(this._walkTarget ? this._walkTarget.faceDeg : undefined);
      } else if (stuck) {
        // Wedged (or budget exceeded): stop where we are. Skip any settle so the
        // body never ends up "sitting"/"lying" mid-floor; just face the desired
        // heading and report a plain standing posture (the settle never happened).
        this._arrival = null;
        this._posture = null;
        this._arrive(this._walkTarget ? this._walkTarget.faceDeg : undefined);
      }
      return;
    }

    // ---- root tween (root command, sequence frames[].root, arrival settle) ----
    if (this._rootElapsed >= this._rootDuration) {
      // Tween finished: hold the DESIRED at the target every frame. Refreshing it
      // (rather than leaving the last committed value) keeps the per-frame
      // constraint's "intended motion" at zero — otherwise a target the body was
      // BLOCKED from reaching would be re-read as new intent and slowly drift it.
      this.root.x = this._targetRoot.x;
      this.root.z = this._targetRoot.z;
      this._maybeStartPending();
      return;
    }
    this._rootElapsed = Math.min(this._rootDuration, this._rootElapsed + dtMs);
    const t = this._rootDuration > 0 ? this._rootElapsed / this._rootDuration : 1;
    const e = smoothstep(t);
    this.root.x = lerp(this._startRoot.x, this._targetRoot.x, e);
    this.root.y = lerp(this._startRoot.y, this._targetRoot.y, e);
    this.root.z = lerp(this._startRoot.z, this._targetRoot.z, e);
    this.root.faceDeg = lerpAngleDeg(this._startRoot.faceDeg, this._targetRoot.faceDeg, e);
    this.root.pitchDeg = lerpAngleDeg(this._startRoot.pitchDeg || 0, this._targetRoot.pitchDeg || 0, e);
    this.root.rollDeg = lerpAngleDeg(this._startRoot.rollDeg || 0, this._targetRoot.rollDeg || 0, e);
    // When a root tween finishes: an in-progress settle is now resting (seated /
    // lying / elevated keeps furniture non-solid from here), and any deferred walk starts.
    if (this._rootElapsed >= this._rootDuration) {
      this._settling = false;
      this._maybeStartPending();
    }
  }

  /**
   * GLOBAL per-frame collision constraint. Pushes the body's root OUT of every
   * solid it overlaps and back onto the walkable floor, so a frame can never END
   * with the body inside a wall/object — regardless of which motion source moved
   * it (path-follow, a root tween, or a sequence's per-frame root deltas).
   *
   * WALLS are ALWAYS solid and are resolved LAST (furniture can never push the
   * body through a wall). FURNITURE is solid too, EXCEPT while the body is
   * deliberately settling onto, resting on (seated / lying / standing on a raised
   * surface), or sliding out of a piece — then only walls are enforced, so the
   * body is placed correctly ON its support and is never shoved off. Stable:
   * resolveCollision is idempotent on an already clear position, so this adds no
   * jitter on top of the locomotion resolver.
   */
  _constrainRoot() {
    // Resting ON something (seat / bed / floor-lying / a raised surface it stands
    // on) makes furniture non-solid so the body keeps its place on the support.
    const furnitureSoft =
      this._settling ||
      this._exitingFurniture ||
      this._isSeatedRoot() ||
      this._isLyingRoot() ||
      this._isElevatedRoot();
    const cols = furnitureSoft ? this._walls : this._collidersWallsLast;

    // INTENDED motion this frame = how far the motion source advanced its RAW
    // target (small for a tween/walk, one big jump for a teleport/placement).
    // Apply it to the body's ACTUAL committed position so a blocked tween stays put
    // instead of letting its runaway target tunnel/teleport the body past a wall.
    const desX = this.root.x;
    const desZ = this.root.z;
    const intDx = desX - this._prevDesiredX;
    const intDz = desZ - this._prevDesiredZ;
    this._prevDesiredX = desX;
    this._prevDesiredZ = desZ;

    let x = this._prevX + intDx;
    let z = this._prevZ + intDz;
    if (cols.length) {
      const dist = Math.hypot(intDx, intDz);
      if (dist > COLLIDE_SWEEP_MAX) {
        // A single-frame jump this large is a teleport / placement (not physical
        // travel): resolve the DESTINATION so it lands clear, without sweeping a
        // path that would wrongly snag on an intervening wall.
        const r = resolveCollision(desX, desZ, cols, BODY_R);
        x = r.x;
        z = r.z;
      } else if (dist > COLLIDE_STEP) {
        // SWEEP from the committed position by the intended delta, in sub-steps
        // smaller than the thinnest wall, resolving (and CARRYING FORWARD) each
        // one — so a fast tween can never skip across a thin wall or pop out the
        // far side of an object. Sliding is preserved (resolveCollision removes
        // only the penetrating component).
        const n = Math.ceil(dist / COLLIDE_STEP);
        const ux = intDx / n;
        const uz = intDz / n;
        let cx = this._prevX;
        let cz = this._prevZ;
        for (let i = 0; i < n; i++) {
          const r = resolveCollision(cx + ux, cz + uz, cols, BODY_R);
          cx = r.x;
          cz = r.z;
        }
        x = cx;
        z = cz;
      } else {
        const r = resolveCollision(x, z, cols, BODY_R);
        x = r.x;
        z = r.z;
      }
    }

    const b = this._bounds;
    x = clamp(x, b.minX, b.maxX);
    z = clamp(z, b.minZ, b.maxZ);
    this.root.x = x;
    this.root.z = z;
    this._prevX = x;
    this._prevZ = z;

    // Once the body is clear of every furniture footprint, re-arm furniture
    // collision (mirrors the walk-path exit handling, for non-walking motion).
    if (this._exitingFurniture && this._clearOfFurniture(x, z)) {
      this._exitingFurniture = false;
    }
  }

  /**
   * Reaching the end of a walk: settle onto furniture (smooth drop to a seat / lie
   * on a mattress, with the matching pose) OR turn to the destination facing. The
   * settle/turn are root tweens with NO collision (a deliberate sit/lie is allowed
   * to move onto the furniture). `tf` is the desired arrival facing.
   */
  _arrive(tf) {
    this._walking = false;
    this._walkPath = null;
    this._walkIndex = 0;
    this._walkTarget = null;

    const arr = this._arrival;
    this._arrival = null;

    // A settle (sit / lie / stand-on) is allowed to move ONTO the support: flag it
    // so the per-frame constraint treats furniture as non-solid (walls stay hard)
    // until the settle tween finishes and the body is resting on it.
    this._settling = !!(arr && arr.settle);

    if (arr && (arr.root || arr.pose)) {
      // Remember the posture we just GROUNDED into (lying / standOn / kneel / …).
      if (arr.posture) this._posture = arr.posture;
      if (arr.pose) {
        this._seq = null;
        this._startPose = clonePose(this.currentPose);
        for (const name of Object.keys(arr.pose)) this.targetPose[name] = arr.pose[name].slice();
        this._poseDuration = Math.max(1, arr.duration || ARRIVE_TURN_MS);
        this._poseElapsed = 0;
      }
      const r = arr.root || {};
      const target = { ...this.root };
      if (typeof r.x === 'number') target.x = r.x;
      if (typeof r.y === 'number') target.y = r.y;
      if (typeof r.z === 'number') target.z = r.z;
      target.faceDeg =
        typeof r.faceDeg === 'number' ? r.faceDeg : typeof tf === 'number' ? tf : this.root.faceDeg;
      target.pitchDeg = typeof r.pitchDeg === 'number' ? r.pitchDeg : 0;
      target.rollDeg = typeof r.rollDeg === 'number' ? r.rollDeg : 0;
      this._startRoot = { ...this.root };
      this._targetRoot = target;
      this._rootDuration = Math.max(1, arr.duration || ARRIVE_TURN_MS);
      this._rootElapsed = 0;
    } else if (typeof tf === 'number') {
      this._startRoot = { ...this.root };
      this._targetRoot = { ...this.root, faceDeg: tf, pitchDeg: 0, rollDeg: 0 };
      this._rootDuration = ARRIVE_TURN_MS;
      this._rootElapsed = 0;
    } else {
      // No arrival and no facing requested: pin the (finished) root tween at the
      // spot we stopped. Without this, the hold-at-target refresh would re-assert
      // the PREVIOUS tween's stale target and snap the body back to it.
      this._startRoot = { ...this.root };
      this._targetRoot = { ...this.root };
      this._rootDuration = 0;
      this._rootElapsed = 0;
    }
  }

  // Ramp the overlay blend weights toward their targets and advance idle clock.
  _updateBlends(dt) {
    this._walkBlend = approach(this._walkBlend, this._walking ? 1 : 0, dt / WALK_BLEND_TIME);

    const settled =
      !this._walking &&
      !this._seq &&
      this._poseElapsed >= this._poseDuration &&
      this._rootElapsed >= this._rootDuration;
    this._idleBlend = approach(this._idleBlend, settled ? 1 : 0, dt / IDLE_BLEND_TIME);
    this._idleClock += dt;

    this._lookBlend = approach(this._lookBlend, this._lookAt ? 1 : 0, dt / LOOK_BLEND_TIME);
  }

  // ---------------------------------------------------------------------------
  // overlay primitives — compose a rotation on top of a joint's BASE euler.
  // ---------------------------------------------------------------------------
  /**
   * Apply a rotation of `rad` about `axis` expressed in the BODY frame, given the
   * joint's parent body-frame world orientation. Converts the world-space delta
   * into the joint's local frame (conjugation) so it lands correctly regardless
   * of how the joint's own local axes are oriented.
   */
  _world(name, parentQ, parentInv, axis, rad) {
    const arr = this._outPose[name];
    if (!arr || !rad) return;
    eulerDegToQuat(arr, _qb); // local base
    _qd.setFromAxisAngle(axis, rad); // body-frame delta
    _qt.copy(parentInv).multiply(_qd).multiply(parentQ).multiply(_qb);
    quatToEulerDeg(_qt, arr);
  }

  /** Apply a hinge rotation about the joint's own LOCAL axis (e.g. a knee). */
  _hinge(name, axis, rad) {
    const arr = this._outPose[name];
    if (!arr || !rad) return;
    eulerDegToQuat(arr, _qb);
    _qd.setFromAxisAngle(axis, rad);
    _qb.multiply(_qd); // base * localDelta
    quatToEulerDeg(_qb, arr);
  }

  /** Head/neck aim: yaw about body +Y, pitch about body +X (up = negative X). */
  _aim(name, yawRad, pitchRad) {
    const arr = this._outPose[name];
    if (!arr) return;
    eulerDegToQuat(arr, _qb);
    _qd.setFromAxisAngle(_AY, yawRad);
    _qt.setFromAxisAngle(_AX, -pitchRad);
    _qd.multiply(_qt).multiply(_qb); // (yaw * pitch) * base
    quatToEulerDeg(_qd, arr);
  }

  // ---------------------------------------------------------------------------
  // compose base pose + overlays, then write to the (model-agnostic) character
  // ---------------------------------------------------------------------------
  _composeAndWrite() {
    const out = this._outPose;
    const base = this.currentPose;
    for (const name in base) {
      const s = base[name];
      let d = out[name];
      if (!d) d = out[name] = [0, 0, 0];
      d[0] = s[0];
      d[1] = s[1];
      d[2] = s[2];
    }

    if (this._walkBlend > 0.001) this._applyWalk();
    if (this._lookAt && this._lookBlend > 0.001) this._applyLookAt();
    if (this._idleBlend > 0.001) this._applyIdle();

    this._writeJoints();
  }

  // Procedural walk cycle, overlaid on top of whatever the base pose is doing.
  _applyWalk() {
    const w = this._walkBlend;
    const phi = this._walkPhase;
    const s = Math.sin(phi);
    const c = Math.cos(phi);

    // Thigh fore/aft swing (left/right in anti-phase). Forward swing of a bone
    // that hangs down is a NEGATIVE rotation about the body +X axis.
    const thighL = A_HIP * s;
    const thighR = -A_HIP * s;
    this._world('LeftUpLeg', _qI, _qI, _AX, -thighL * w);
    this._world('RightUpLeg', _qI, _qI, _AX, -thighR * w);

    // Knee flexes during swing (peaks as the leg passes under the body moving
    // forward); always >= 0 so the knee never hyperextends.
    const kneeL = A_KNEE * (0.5 + 0.5 * c);
    const kneeR = A_KNEE * (0.5 - 0.5 * c);
    this._hinge('LeftLeg', _AX, kneeL * w);
    this._hinge('RightLeg', _AX, kneeR * w);

    // Arms counter-swing (contralateral to the legs).
    const armL = -A_ARM * s; // opposite the left leg
    const armR = A_ARM * s;
    this._world('LeftUpperArm', _qPArmL, _qPArmLInv, _AX, -armL * w);
    this._world('RightUpperArm', _qPArmR, _qPArmRInv, _AX, -armR * w);

    // Torso/pelvis: shoulders rotate with the stride, pelvis counter-rotates and
    // lists slightly side to side.
    this._world('Chest', _qI, _qI, _AY, A_CHESTYAW * s * w);
    this._world('Hips', _qI, _qI, _AY, -A_HIPYAW * s * w);
    this._world('Hips', _qI, _qI, _AZ, A_HIPROLL * s * w);
  }

  // Aim the head/neck toward a world point as a clamped additive bias.
  _applyLookAt() {
    const la = this._lookAt;
    const hx = this.root.x;
    const hz = this.root.z;
    const hy = this.root.y + HEAD_HEIGHT;
    const dx = la[0] - hx;
    const dy = la[1] - hy;
    const dz = la[2] - hz;
    const horiz = Math.hypot(dx, dz);
    if (horiz < 1e-4 && Math.abs(dy) < 1e-4) return;

    let yaw = wrap180(Math.atan2(dx, dz) * R2D - this.root.faceDeg);
    let pitch = Math.atan2(dy, Math.max(1e-4, horiz)) * R2D;
    yaw = clamp(yaw, -LOOK_YAW_MAX, LOOK_YAW_MAX);
    pitch = clamp(pitch, -LOOK_PITCH_MAX, LOOK_PITCH_MAX);

    // Split the aim across neck + head, eased by the look blend. Because this is
    // a (clamped) additive bias on top of the base pose, it cooperates with —
    // rather than overrides — any pose-driven head rotation.
    const w = this._lookBlend;
    const yk = yaw * 0.5 * w * D2R;
    const pk = pitch * 0.5 * w * D2R;
    this._aim('Neck', yk, pk);
    this._aim('Head', yk, pk);
  }

  // Subtle "alive" motion when fully settled: breathing + slow weight shift.
  _applyIdle() {
    const w = this._idleBlend;
    const t = this._idleClock;
    const br = Math.sin(t * BREATHE_W);
    const sw = Math.sin(t * SWAY_W);
    this._world('Spine', _qI, _qI, _AX, IDLE_SPINE * br * w);
    this._world('Chest', _qI, _qI, _AX, IDLE_CHEST * br * w);
    this._world('Head', _qI, _qI, _AY, IDLE_HEAD * sw * w);
    this._world('Hips', _qI, _qI, _AZ, IDLE_HIP * sw * w);
  }

  _writeJoints() {
    const c = this.character;
    if (!c || typeof c.setCanonicalRotation !== 'function') return;
    const hasJoint = typeof c.hasJoint === 'function' ? c.hasJoint.bind(c) : null;
    const out = this._outPose;
    for (const name in out) {
      if (hasJoint && !hasJoint(name)) continue;
      c.setCanonicalRotation(name, out[name]);
    }
  }

  _writeRoot() {
    const o = this.character && this.character.object3D;
    if (!o) return;
    let bob = 0;
    if (this._walkBlend > 0.001) {
      // Body rises twice per stride; tiny so it never reads as "sitting".
      bob = WALK_BOB * (0.5 - 0.5 * Math.cos(this._walkPhase * 2)) * this._walkBlend;
    }
    o.position.set(this.root.x, this.root.y + bob, this.root.z);
    // Whole-body orientation = Ry(face)·Rx(pitch)·Rz(roll): yaw to face, then tilt
    // forward/back (pitch) to lie on the back/front, then roll (about the long
    // axis) to lie on a side. pitch/roll are 0 for standing/sitting/walking, so
    // this reduces to a plain facing yaw (identical to the previous behaviour).
    _qRoot.setFromAxisAngle(_AY, this.root.faceDeg * D2R);
    _qRootT.setFromAxisAngle(_AX, (this.root.pitchDeg || 0) * D2R);
    _qRoot.multiply(_qRootT);
    _qRootT.setFromAxisAngle(_AZ, (this.root.rollDeg || 0) * D2R);
    _qRoot.multiply(_qRootT);
    o.quaternion.copy(_qRoot);
  }

  // ---------------------------------------------------------------------------
  // state summary (sent to the brain each command) — keep it COMPACT
  // ---------------------------------------------------------------------------
  /**
   * Compact CURRENT-STATE memory for the brain. Besides where/how the body is, it
   * now reports the EXACT current angles of every non-rest joint ("pose"), what it
   * is doing ("currentAction"), and whether it's neutral ("atRest") — so the brain
   * can build precise RELATIVE / INCREMENTAL / "other side" edits ON TOP of the
   * real state instead of guessing. Stays bounded: rest joints are omitted and the
   * non-rest list is capped (a neutral body reports pose:{}, atRest:true).
   */
  getStateSummary() {
    const r2 = (n) => Math.round(n * 100) / 100;
    // Coarse posture: the LIVE root wins for walking / lying (never stale); the
    // remembered canonical posture refines the upright/lowered cases (kneeling,
    // crouching, standing-on, sitting-on-floor); else derive from the root height.
    const def = this._posture ? POSTURE_DEFS[this._posture] : null;
    let posture;
    if (this._walking) posture = 'walking';
    else if (this._isLyingRoot()) posture = 'lying';
    else if (def && def.coarse !== 'lying') posture = def.coarse;
    else if (this.root.y <= -0.15) posture = 'sitting';
    else posture = 'standing';

    // Compact furniture affordances so the brain knows what it can sit/lie on.
    const seats = [];
    const beds = [];
    for (const name of Object.keys(this.locations)) {
      const l = this.locations[name];
      if (!l) continue;
      if (l.kind === 'sit') seats.push(name);
      else if (l.kind === 'lie') beds.push(name);
    }

    // Occupiable SURFACES (names + kind + top height) so the brain knows exactly
    // what it can stand-on / sit-on / lie-on, and how high each top is. Compact +
    // capped so the state stays small.
    const surfaces = [];
    for (let i = 0; i < this.surfaces.length && i < SURFACE_REPORT_MAX; i++) {
      const s = this.surfaces[i];
      surfaces.push({ name: s.name, kind: s.kind, topHeight: s.topHeight });
    }

    // CURRENT POSE: every joint meaningfully off its REST value, with its ACTUAL
    // current angle (deg, rounded). This is the body's working memory — it lets the
    // brain do "raise it higher" (bump the reported angle), "the other arm" (mirror
    // to the opposite-side joint), "undo" (revert toward rest), etc. Capped so even
    // a busy full-body pose stays small; a neutral body reports {} (atRest).
    const nonRest = this._nonRestJoints();
    const pose = {};
    for (let i = 0; i < nonRest.length && i < POSE_REPORT_MAX; i++) {
      const [name, cur] = nonRest[i];
      pose[name] = [Math.round(cur[0]), Math.round(cur[1]), Math.round(cur[2])];
    }
    const atRest = nonRest.length === 0;

    const summary = {
      position: { x: r2(this.root.x), z: r2(this.root.z) },
      faceDeg: Math.round(this.root.faceDeg),
      posture,
      pose,
      atRest,
      currentAction: this._describeCurrentAction(posture, atRest),
      lastSay: this._lastSay || undefined,
      locations: Object.keys(this.locations),
    };
    // The precise canonical posture (one of protocol POSTURES) when known — lets
    // the brain reason about the exact pose it is in (e.g. lieSide vs lieBack).
    if (this._posture) summary.postureName = this._posture;
    // Which room the body is currently standing in (a compact spatial hint).
    try {
      const rm = roomAt(this.root.x, this.root.z);
      if (rm) summary.room = rm;
    } catch {
      /* roomAt is best-effort; never break the summary */
    }
    if (seats.length) summary.seats = seats;
    if (beds.length) summary.beds = beds;
    if (surfaces.length) summary.surfaces = surfaces;

    return summary;
  }

  /**
   * The non-rest joints as [name, currentTriple, maxAxisDelta], sorted MOST
   * deviated first. Shared by getStateSummary (rounded + capped) and serialize
   * (exact, uncapped) so both agree on what "non-rest" means.
   */
  _nonRestJoints() {
    const out = [];
    for (const name in this.currentPose) {
      const rest = REST_POSE[name];
      if (!rest) continue;
      const cur = this.currentPose[name];
      const m = poseAxisDelta(cur, rest);
      if (m >= POSE_REST_EPS_DEG) out.push([name, cur, m]);
    }
    out.sort((a, b) => b[2] - a[2]);
    return out;
  }

  /** Short descriptor of an action's INTENT (the body's currentAction memory). */
  _describeAction(action, isSettle) {
    let desc = '';
    if (action.moveTo) {
      const tgt = typeof action.moveTo.target === 'string' ? action.moveTo.target : null;
      if (tgt) desc = `${isSettle ? 'going to' : 'walking to'} ${tgt}`;
      else desc = 'walking';
    } else if (action.sequence) {
      desc = action.say || 'animating';
    } else if (action.pose) {
      desc = action.say || 'posing';
    } else if (action.root) {
      desc = action.say || 'moving';
    } else if (action.lookAt) {
      desc = action.say || 'looking';
    } else {
      desc = action.say || '';
    }
    return String(desc || '').slice(0, ACTION_DESC_MAX);
  }

  /**
   * What the body is doing NOW: the LIVE posture wins for walk/sit/lie (so it can
   * never be stale), otherwise fall back to the last action descriptor (a `say` or
   * "posing") or a rest note. Always a short string.
   */
  _describeCurrentAction(posture, atRest) {
    if (posture === 'walking') {
      return this._lastMoveTarget ? `walking to ${this._lastMoveTarget}` : 'walking';
    }
    if (posture === 'sitting') {
      const s = this._nearestFurnitureName('sit');
      return s ? `sitting on ${s}` : 'sitting';
    }
    if (posture === 'lying') {
      const b = this._nearestFurnitureName('lie');
      return b ? `lying on ${b}` : 'lying down';
    }
    if (posture === 'kneeling') return 'kneeling';
    if (posture === 'crouching') return 'crouching';
    const last = this._currentAction || this._lastSay || '';
    // Standing: a stale move verb (we have since arrived) reads better as a rest note.
    if (atRest && (!last || /^(walking|going|moving)\b/i.test(last))) return 'standing at rest';
    return (last || 'standing').slice(0, ACTION_DESC_MAX);
  }

  /** Name of the nearest sit/lie anchor within `maxDist` of the body, or null. */
  _nearestFurnitureName(kind, maxDist = 0.7) {
    let best = null;
    let bestD = maxDist * maxDist;
    for (const name of Object.keys(this.locations)) {
      const l = this.locations[name];
      if (!l || l.kind !== kind) continue;
      const dx = (l.x || 0) - this.root.x;
      const dz = (l.z || 0) - this.root.z;
      const d = dx * dx + dz * dz;
      if (d <= bestD) {
        bestD = d;
        best = name;
      }
    }
    return best;
  }

  // ---------------------------------------------------------------------------
  // serialize / restore — lightweight persistence (localStorage round-trip)
  // ---------------------------------------------------------------------------
  /**
   * Compact, exact snapshot for persistence: the NON-REST joints (rest joints are
   * implied), the root transform, and a posture label. Pairs with restore() so a
   * page reload resumes exactly where the body was. NOT for the brain prompt — it
   * is allowed to be a bit larger (it lives in localStorage, not the prompt).
   */
  serialize() {
    const pose = {};
    for (const [name, cur] of this._nonRestJoints()) {
      pose[name] = [r1(cur[0]), r1(cur[1]), r1(cur[2])];
    }
    // Coarse posture label (back-compat). The exact physical state is fully
    // captured by root (incl. pitch + roll) + the non-rest pose, so restore()
    // reconstructs e.g. lying-on-the-floor regardless of this label.
    let posture = 'standing';
    if (this._isLyingRoot()) posture = 'lying';
    else if (this.root.y <= -0.15) posture = 'sitting';
    return {
      pose,
      root: {
        x: r1(this.root.x),
        y: r1(this.root.y),
        z: r1(this.root.z),
        faceDeg: Math.round(this.root.faceDeg),
        pitchDeg: Math.round(this.root.pitchDeg || 0),
        rollDeg: Math.round(this.root.rollDeg || 0),
      },
      posture,
      // The canonical posture we are IN (one of protocol POSTURES) so a reload
      // restores e.g. "lying on the floor" / "standing on the table" precisely.
      postureName: this._posture || undefined,
    };
  }

  /**
   * Instantly restore a serialized snapshot (no animation). Rebuilds the base pose
   * from REST + the saved non-rest joints, places the root, and CANCELS any
   * in-flight motion/sequence — WITHOUT disturbing the collision / posture systems:
   * the anti-tunnel bookkeeping is re-synced to the restored spot so the very next
   * frame's per-frame constraint sees zero intended motion (no teleport/sweep), and
   * a restored seat/bed posture is left resting (furniture stays soft while seated/
   * lying). Permissive about input; never throws. Returns true on success.
   */
  restore(state) {
    try {
      if (!state || typeof state !== 'object') return false;
      const fin = (v) => typeof v === 'number' && Number.isFinite(v);

      // 1) Base pose: start from REST, overlay only the saved non-rest joints.
      const pose = clonePose(REST_POSE);
      const sp = state.pose;
      if (sp && typeof sp === 'object') {
        for (const name of Object.keys(sp)) {
          if (!REST_POSE[name]) continue; // ignore unknown joints
          const a = sp[name];
          if (Array.isArray(a) && fin(a[0]) && fin(a[1]) && fin(a[2])) {
            pose[name] = [a[0], a[1], a[2]];
          }
        }
      }
      this.currentPose = pose;
      this.targetPose = clonePose(pose);
      this._startPose = clonePose(pose);
      this._poseDuration = 0;
      this._poseElapsed = 0;

      // 2) Root transform (default to upright/grounded for any missing field).
      const rt = state.root || {};
      this.root.x = fin(rt.x) ? rt.x : this.root.x;
      this.root.y = fin(rt.y) ? rt.y : 0;
      this.root.z = fin(rt.z) ? rt.z : this.root.z;
      this.root.faceDeg = fin(rt.faceDeg) ? rt.faceDeg : this.root.faceDeg;
      this.root.pitchDeg = fin(rt.pitchDeg) ? rt.pitchDeg : 0;
      this.root.rollDeg = fin(rt.rollDeg) ? rt.rollDeg : 0;
      // Canonical posture memory (validated against the known postures).
      this._posture = POSTURE_DEFS[state.postureName] ? state.postureName : null;

      // 3) Cancel any in-flight motion so nothing fights the restore; hold the
      //    root tween at the restored transform.
      this._seq = null;
      this._walking = false;
      this._walkPath = null;
      this._walkTarget = null;
      this._walkIndex = 0;
      this._pendingMove = null;
      this._arrival = null;
      this._lookAt = null;
      this._startRoot = { ...this.root };
      this._targetRoot = { ...this.root };
      this._rootDuration = 0;
      this._rootElapsed = 0;

      // 4) Collision/posture flags + anti-tunnel sync. A restored resting pose
      //    (seated / lying / standing on a surface) is left resting (the per-frame
      //    constraint already treats furniture as soft then); a restored standing
      //    pose that happens to overlap a furniture footprint is allowed to ease
      //    out (walls stay hard). Syncing _prev*/_prevDesired* to the restored spot
      //    makes the next frame's intended motion zero, so the constraint never
      //    teleports/sweeps the body.
      const resting = this._isSeatedRoot() || this._isLyingRoot() || this._isElevatedRoot();
      this._settling = false;
      this._exitingFurniture = !resting && !this._clearOfFurniture(this.root.x, this.root.z);
      this._prevX = this.root.x;
      this._prevZ = this.root.z;
      this._prevDesiredX = this.root.x;
      this._prevDesiredZ = this.root.z;

      // 5) Push the restored pose + root to the rig immediately.
      this._composeAndWrite();
      this._writeRoot();
      return true;
    } catch {
      // restore() must never throw.
      return false;
    }
  }
}
