// =============================================================================
// PoseEngine.js  —  applies Actions to the Character and interpolates over time.
// =============================================================================
// Contract:
//   new PoseEngine(character, locations)
//     .apply(action)        // accepts a raw or normalized Action
//     .update(dt)           // call every frame (dt in seconds)
//     .getStateSummary()    // compact state for the brain
//
// Phase 0 implements this minimally but correctly: per-joint linear euler
// interpolation, simple root tween, simple constant-speed locomotion, and basic
// keyframed sequences. The pose-engine agent will deepen this (slerp, proper
// walk cycle, IK, etc.) without changing the public surface.
// =============================================================================

import { REST_POSE } from './rig.js';
import { normalizeAction, DEFAULT_DURATION_MS } from '../protocol.js';

const D2R = Math.PI / 180;
const WALK_SPEED = 1.5; // meters / second
const ARRIVE_EPS = 0.05; // meters

const clonePose = (p) => {
  const out = {};
  for (const k of Object.keys(p)) out[k] = p[k].slice();
  return out;
};

const smoothstep = (t) => t * t * (3 - 2 * t);

const lerp = (a, b, t) => a + (b - a) * t;

/** Interpolate degrees by the shortest path and return a value in (-180,180]. */
function lerpAngleDeg(a, b, t) {
  let d = ((b - a + 540) % 360) - 180;
  return a + d * t;
}

export class PoseEngine {
  constructor(character, locations) {
    this.character = character;
    this.locations = locations || {};

    this.currentPose = clonePose(REST_POSE);
    this.targetPose = clonePose(REST_POSE);
    this._startPose = clonePose(REST_POSE);

    this._poseDuration = 0; // ms
    this._poseElapsed = 0; // ms

    // Root transform (world placement of the whole character).
    this.root = { x: 0, y: 0, z: 0, faceDeg: 0 };
    this._startRoot = { ...this.root };
    this._targetRoot = { ...this.root };
    this._rootDuration = 0;
    this._rootElapsed = 0;

    // Locomotion.
    this._walking = false;
    this._walkTarget = null; // { x, z, faceDeg? }

    // Sequence playback.
    this._seq = null;

    this._lastSay = '';

    this._writePose(); // push initial rest pose to the rig
    this._writeRoot();
  }

  // ---------------------------------------------------------------------------
  // apply
  // ---------------------------------------------------------------------------
  /** @param {object} rawAction */
  apply(rawAction) {
    const action = normalizeAction(rawAction);
    if (typeof action.say === 'string') this._lastSay = action.say;

    const duration = action.durationMs || DEFAULT_DURATION_MS;

    // A sequence takes over pose control while it plays.
    if (action.sequence) {
      this._startSequence(action.sequence, duration);
    } else if (action.pose) {
      this._seq = null;
      this._startPose = clonePose(this.currentPose);
      for (const name of Object.keys(action.pose)) {
        this.targetPose[name] = action.pose[name].slice();
      }
      this._poseDuration = duration;
      this._poseElapsed = 0;
    }

    if (action.moveTo) {
      this._beginMove(action.moveTo);
    } else if (action.root) {
      this._walking = false;
      this._startRoot = { ...this.root };
      this._targetRoot = { ...this.root, ...action.root };
      this._rootDuration = duration;
      this._rootElapsed = 0;
    }

    // lookAt is accepted by the contract; a basic implementation lands in Phase 1
    // (it must cooperate with pose-driven head rotation). Stored for now.
    if (action.lookAt) this._lookAt = action.lookAt.slice();

    return action;
  }

  _beginMove(moveTo) {
    let dest = null;
    if (moveTo.target && this.locations[moveTo.target]) {
      dest = { ...this.locations[moveTo.target] };
    } else if (typeof moveTo.x === 'number' || typeof moveTo.z === 'number') {
      dest = { x: moveTo.x ?? this.root.x, z: moveTo.z ?? this.root.z };
    }
    if (!dest) return;
    if (typeof moveTo.faceDeg === 'number') dest.faceDeg = moveTo.faceDeg;

    this._walkTarget = {
      x: dest.x ?? this.root.x,
      z: dest.z ?? this.root.z,
      faceDeg: dest.faceDeg,
    };
    this._walking = true;
  }

  _startSequence(sequence, duration) {
    // Build a flat list of keyframe targets with per-segment durations.
    const frames = sequence.frames.slice().sort((a, b) => a.t - b.t);
    this._seq = {
      frames,
      duration,
      loop: sequence.loop,
      index: -1, // -1 means "transition from current into frame 0"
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
    const dtMs = dt * 1000;

    this._updatePose(dtMs);
    this._updateSequence(dtMs);
    this._updateRoot(dt, dtMs);

    this._writePose();
    this._writeRoot();
  }

  _updatePose(dtMs) {
    if (this._poseElapsed >= this._poseDuration) return;
    this._poseElapsed = Math.min(this._poseDuration, this._poseElapsed + dtMs);
    const t = this._poseDuration > 0 ? this._poseElapsed / this._poseDuration : 1;
    const e = smoothstep(t);
    for (const name of Object.keys(this.targetPose)) {
      const a = this._startPose[name] || this.targetPose[name];
      const b = this.targetPose[name];
      const cur = this.currentPose[name] || a.slice();
      cur[0] = lerpAngleDeg(a[0], b[0], e);
      cur[1] = lerpAngleDeg(a[1], b[1], e);
      cur[2] = lerpAngleDeg(a[2], b[2], e);
      this.currentPose[name] = cur;
    }
  }

  _updateSequence(_dtMs) {
    const seq = this._seq;
    if (!seq) return;
    if (this._poseElapsed < this._poseDuration) return; // current segment still tweening

    const nextIndex = seq.index + 1;
    if (nextIndex < seq.frames.length) {
      this._enterSeqSegment(nextIndex, false);
      return;
    }

    // Reached the end of the frame list.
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
    if (this._walking && this._walkTarget) {
      const tx = this._walkTarget.x;
      const tz = this._walkTarget.z;
      const dx = tx - this.root.x;
      const dz = tz - this.root.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= ARRIVE_EPS) {
        this.root.x = tx;
        this.root.z = tz;
        if (typeof this._walkTarget.faceDeg === 'number') this.root.faceDeg = this._walkTarget.faceDeg;
        this._walking = false;
        this._walkTarget = null;
      } else {
        const step = Math.min(dist, WALK_SPEED * dt);
        this.root.x += (dx / dist) * step;
        this.root.z += (dz / dist) * step;
        // Face the direction of travel (0deg = +Z, 90deg = +X).
        const travelDeg = Math.atan2(dx, dz) / D2R;
        this.root.faceDeg = lerpAngleDeg(this.root.faceDeg, travelDeg, Math.min(1, dt * 8));
      }
      return;
    }

    if (this._rootElapsed >= this._rootDuration) return;
    this._rootElapsed = Math.min(this._rootDuration, this._rootElapsed + dtMs);
    const t = this._rootDuration > 0 ? this._rootElapsed / this._rootDuration : 1;
    const e = smoothstep(t);
    this.root.x = lerp(this._startRoot.x, this._targetRoot.x, e);
    this.root.y = lerp(this._startRoot.y, this._targetRoot.y, e);
    this.root.z = lerp(this._startRoot.z, this._targetRoot.z, e);
    this.root.faceDeg = lerpAngleDeg(this._startRoot.faceDeg, this._targetRoot.faceDeg, e);
  }

  // ---------------------------------------------------------------------------
  // writers
  // ---------------------------------------------------------------------------
  _writePose() {
    const joints = this.character.joints;
    for (const name of Object.keys(this.currentPose)) {
      const node = joints[name];
      if (!node) continue;
      const [x, y, z] = this.currentPose[name];
      node.rotation.set(x * D2R, y * D2R, z * D2R, 'XYZ');
    }
  }

  _writeRoot() {
    const o = this.character.object3D;
    o.position.set(this.root.x, this.root.y, this.root.z);
    o.rotation.y = this.root.faceDeg * D2R;
  }

  // ---------------------------------------------------------------------------
  // state summary (sent to the brain each command)
  // ---------------------------------------------------------------------------
  getStateSummary() {
    const r2 = (n) => Math.round(n * 100) / 100;
    let posture = 'standing';
    if (this._walking) posture = 'walking';
    else if (this.root.y <= -0.2) posture = 'sitting';

    return {
      position: { x: r2(this.root.x), z: r2(this.root.z) },
      faceDeg: Math.round(this.root.faceDeg),
      posture,
      lastSay: this._lastSay || undefined,
      locations: Object.keys(this.locations),
    };
  }
}
