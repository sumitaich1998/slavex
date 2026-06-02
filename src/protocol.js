// =============================================================================
// protocol.js  —  SHARED CONTRACT: the Action schema + normalizeAction()
// =============================================================================
// The brain (server) emits an "Action". The frontend (PoseEngine) consumes it.
// normalizeAction() is the single validation/sanitization boundary between them:
// it is permissive about input shape but guarantees a safe, well-formed Action
// out. It MUST NEVER throw.
//
// Action shape (all fields optional unless noted):
// {
//   say?:        string,                     // short line the character "says"
//   durationMs:  number,                     // transition time (REQUIRED in output)
//   pose?:       { [jointName]: [x,y,z] },   // absolute local euler degrees
//   sequence?:   {                           // keyframed animation
//     loop?: boolean | number,               // true = forever, N = N times
//     frames: [ { t:number,                  // 0..1 normalized time within duration
//                 pose?: {...},
//                 root?: { x?,y?,z?,faceDeg? } } ]
//   },
//   moveTo?:     { target?:string, x?:number, z?:number, faceDeg?:number },
//   root?:       { x?:number, y?:number, z?:number, faceDeg?:number },
//   lookAt?:     [x,y,z]
// }
// =============================================================================

import { JOINT_NAMES } from './character/rig.js';

export const DEFAULT_DURATION_MS = 800;
const MIN_DURATION_MS = 100;
const MAX_DURATION_MS = 12000;
const ANGLE_LIMIT = 180;

// Fast membership lookup for joint-name validation.
const JOINT_SET = new Set(JOINT_NAMES);

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const num = (v, fallback = 0) => (isNum(v) ? v : isNum(Number(v)) ? Number(v) : fallback);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Clamp an angle (degrees) into [-180, 180], coercing strings/junk to 0. */
function clampAngle(v) {
  return clamp(num(v, 0), -ANGLE_LIMIT, ANGLE_LIMIT);
}

/** Coerce a value into a clean [x,y,z] degree triple, or return null if hopeless. */
function toTriple(v) {
  if (Array.isArray(v)) {
    return [clampAngle(v[0]), clampAngle(v[1]), clampAngle(v[2])];
  }
  // Also accept {x,y,z} objects for robustness against model output drift.
  if (v && typeof v === 'object') {
    if ('x' in v || 'y' in v || 'z' in v) {
      return [clampAngle(v.x), clampAngle(v.y), clampAngle(v.z)];
    }
  }
  return null;
}

/** Sanitize a pose map: keep only known joints with valid triples. */
function cleanPose(raw) {
  if (!raw || typeof raw !== 'object') return undefined;
  const out = {};
  let count = 0;
  for (const name of Object.keys(raw)) {
    if (!JOINT_SET.has(name)) continue; // drop unknown joints
    const triple = toTriple(raw[name]);
    if (!triple) continue;
    out[name] = triple;
    count++;
  }
  return count > 0 ? out : undefined;
}

/** Sanitize a root/move transform { x?,y?,z?,faceDeg? }. Returns undefined if empty. */
function cleanTransform(raw) {
  if (!raw || typeof raw !== 'object') return undefined;
  const out = {};
  if (isNum(raw.x) || isNum(Number(raw.x))) out.x = num(raw.x);
  if (isNum(raw.y) || isNum(Number(raw.y))) out.y = num(raw.y);
  if (isNum(raw.z) || isNum(Number(raw.z))) out.z = num(raw.z);
  if (raw.faceDeg !== undefined) out.faceDeg = num(raw.faceDeg);
  return Object.keys(out).length > 0 ? out : undefined;
}

/** Sanitize a sequence { loop?, frames:[...] }. Returns undefined if no valid frames. */
function cleanSequence(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.frames)) return undefined;
  const frames = [];
  for (const f of raw.frames) {
    if (!f || typeof f !== 'object') continue;
    const frame = { t: clamp(num(f.t, frames.length ? 1 : 0), 0, 1) };
    const pose = cleanPose(f.pose);
    if (pose) frame.pose = pose;
    const root = cleanTransform(f.root);
    if (root) frame.root = root;
    // Keep a frame even if it only advances time (lets the engine hold a pose).
    frames.push(frame);
  }
  if (frames.length === 0) return undefined;
  let loop = false;
  if (raw.loop === true) loop = true;
  else if (isNum(raw.loop)) loop = clamp(Math.floor(raw.loop), 0, 1000);
  return { loop, frames };
}

/** Sanitize a moveTo { target?, x?, z?, faceDeg? }. */
function cleanMoveTo(raw) {
  if (!raw || typeof raw !== 'object') return undefined;
  const out = {};
  if (typeof raw.target === 'string' && raw.target.trim()) out.target = raw.target.trim();
  if (raw.x !== undefined) out.x = num(raw.x);
  if (raw.z !== undefined) out.z = num(raw.z);
  if (raw.faceDeg !== undefined) out.faceDeg = num(raw.faceDeg);
  return out.target || 'x' in out || 'z' in out ? out : undefined;
}

/**
 * normalizeAction(raw) -> clean Action. Permissive but safe; never throws.
 * @param {any} raw
 * @returns {{say?:string, durationMs:number, pose?:object, sequence?:object,
 *            moveTo?:object, root?:object, lookAt?:number[]}}
 */
export function normalizeAction(raw) {
  try {
    if (!raw || typeof raw !== 'object') return { durationMs: DEFAULT_DURATION_MS };

    const action = {
      durationMs: clamp(num(raw.durationMs, DEFAULT_DURATION_MS), MIN_DURATION_MS, MAX_DURATION_MS),
    };

    if (typeof raw.say === 'string' && raw.say.trim()) {
      action.say = raw.say.trim().slice(0, 400);
    }

    const pose = cleanPose(raw.pose);
    if (pose) action.pose = pose;

    const sequence = cleanSequence(raw.sequence);
    if (sequence) action.sequence = sequence;

    const moveTo = cleanMoveTo(raw.moveTo);
    if (moveTo) action.moveTo = moveTo;

    const root = cleanTransform(raw.root);
    if (root) action.root = root;

    if (Array.isArray(raw.lookAt) && raw.lookAt.length === 3 && raw.lookAt.every((n) => isNum(num(n)))) {
      action.lookAt = [num(raw.lookAt[0]), num(raw.lookAt[1]), num(raw.lookAt[2])];
    }

    return action;
  } catch {
    // Absolute safety net: a valid, do-nothing action.
    return { durationMs: DEFAULT_DURATION_MS };
  }
}
