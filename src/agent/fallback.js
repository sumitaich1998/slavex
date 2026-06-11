// =============================================================================
// agent/fallback.js  —  deterministic, keyword-based safety net (NOT the brain)
// =============================================================================
// Ported from the old `server/brain.js#fallback`. When there is no API key, the
// LLM call fails, or anything else goes wrong, the agent uses this so the pipeline
// NEVER breaks: it maps a handful of common commands to a sane Action by keyword.
// Pure (rig data only) so it runs in the browser and Node. Returns a RAW action
// (the caller normalizes it). Replies are prefixed so it's clear the brain is off.
// =============================================================================

import { REST_POSE, CALIBRATION_POSES } from '../character/rig.js';

/**
 * @param {string} text
 * @param {object} state
 * @returns {object} a raw Action (will be normalized by the caller)
 */
export function fallback(text, state) {
  const t = String(text || '').toLowerCase();
  const has = (...words) => words.some((w) => t.includes(w));

  // sit
  if (has('sit', 'seat')) {
    return { durationMs: 900, pose: CALIBRATION_POSES.sit, root: { y: -0.45 }, say: '(brain offline) Sitting down.' };
  }

  // stand / get up / reset
  if (has('stand', 'get up', 'stand up', 'rest', 'relax', 'reset')) {
    return { durationMs: 800, pose: REST_POSE, root: { y: 0 }, say: '(brain offline) Standing.' };
  }

  // t-pose
  if (has('t-pose', 'tpose', 't pose')) {
    return { durationMs: 800, pose: CALIBRATION_POSES.tpose, say: '(brain offline) T-pose.' };
  }

  // arms up / raise arms
  if (has('arms up', 'raise your arms', 'raise both', 'hands up', 'reach up')) {
    return { durationMs: 700, pose: CALIBRATION_POSES.arms_up, say: '(brain offline) Arms up.' };
  }

  // wave
  if (has('wave', 'hello', 'hi ', 'greet')) {
    return {
      durationMs: 1600,
      say: '(brain offline) Waving!',
      sequence: {
        loop: 2,
        frames: [
          { t: 0.0, pose: { RightUpperArm: [0, 0, -10], RightForearm: [0, 0, 90], RightHand: [0, 0, 0] } },
          { t: 0.5, pose: { RightForearm: [0, 0, 60], RightHand: [0, 0, 25] } },
          { t: 1.0, pose: { RightForearm: [0, 0, 90], RightHand: [0, 0, -25] } },
        ],
      },
    };
  }

  // point down with left index
  if (has('point') && has('down')) {
    return { durationMs: 700, pose: CALIBRATION_POSES.point_down_left_index, say: '(brain offline) Pointing down.' };
  }

  // walk / go to <location>
  if (has('walk', 'go to', 'move to', 'head to', 'walk to')) {
    const locations = (state && Array.isArray(state.locations) && state.locations) || [];
    const target = matchLocation(t, locations);
    if (target) {
      return { durationMs: 2500, moveTo: { target }, say: `(brain offline) Walking to the ${target}.` };
    }
    return { durationMs: 2000, moveTo: { target: 'center' }, say: '(brain offline) Walking.' };
  }

  // raise right / left arm
  if (has('right arm', 'right hand') && has('raise', 'lift', 'up')) {
    return { durationMs: 700, pose: { RightUpperArm: [0, 0, 0] }, say: '(brain offline) Right arm up.' };
  }
  if (has('left arm', 'left hand') && has('raise', 'lift', 'up')) {
    return { durationMs: 700, pose: { LeftUpperArm: [0, 0, 0] }, say: '(brain offline) Left arm up.' };
  }

  // default: a tiny shrug
  return {
    durationMs: 600,
    pose: { LeftUpperArm: [0, 0, 70], RightUpperArm: [0, 0, -70] },
    say: '(brain unavailable)',
  };
}

function matchLocation(text, locations) {
  for (const name of locations) {
    const spaced = name.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
    if (text.includes(name.toLowerCase()) || text.includes(spaced)) return name;
  }
  return null;
}
