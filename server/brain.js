// =============================================================================
// brain.js  —  think(text, state) -> Action, via the cursor-agent CLI.
// =============================================================================
// The character's "brain" is the cursor-agent CLI invoked headlessly in
// read-only ("ask") mode. We build a prompt, run the agent with a hard timeout,
// robustly extract the inner JSON Action from the envelope, normalize it, and
// return it. On ANY failure we return a deterministic local fallback so the
// pipeline never breaks. think() never throws.
// =============================================================================

import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildPrompt } from './brainPrompt.js';
import { normalizeAction } from '../src/protocol.js';
import { REST_POSE, CALIBRATION_POSES } from '../src/character/rig.js';

const PROJECT_ROOT = fileURLToPath(new URL('..', import.meta.url));
// Opus 4.8 Max *thinks* before answering, so it can take tens of seconds. Give it
// plenty of headroom before the deterministic fallback kicks in. macOS has no
// `timeout` command, so the timeout is implemented in Node (spawn + kill below).
const BRAIN_TIMEOUT_MS = Number(process.env.BRAIN_TIMEOUT_MS) || 100000;
// Default to Opus 4.8 1M Max Thinking Fast (verified slug via `cursor-agent models`).
// Overridable via env so we can A/B faster models without editing code.
const MODEL = process.env.BRAIN_MODEL || 'claude-opus-4-8-thinking-max-fast';

// Session reuse: keep context across commands so relative requests ("raise it
// higher") work. Reset on any error to avoid poisoning future calls.
let sessionId = null;

// -----------------------------------------------------------------------------
// cursor-agent invocation (with a Node-implemented timeout; macOS has no `timeout`)
// -----------------------------------------------------------------------------
function runCursorAgent(prompt, resumeId) {
  return new Promise((resolve, reject) => {
    const args = ['-p', prompt, '--output-format', 'json', '--mode', 'ask', '--trust', '--model', MODEL];
    if (resumeId) args.push('--resume', resumeId);

    let child;
    try {
      child = spawn('cursor-agent', args, { cwd: PROJECT_ROOT });
    } catch (err) {
      return reject(err);
    }

    let stdout = '';
    let stderr = '';
    let settled = false;

    const finish = (fn, arg) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      fn(arg);
    };

    const timer = setTimeout(() => {
      try {
        child.kill('SIGKILL');
      } catch {
        /* ignore */
      }
      finish(reject, new Error(`cursor-agent timed out after ${BRAIN_TIMEOUT_MS}ms`));
    }, BRAIN_TIMEOUT_MS);

    child.stdout.on('data', (d) => (stdout += d.toString()));
    child.stderr.on('data', (d) => (stderr += d.toString()));
    child.on('error', (err) => finish(reject, err));
    child.on('close', (code) => {
      if (code === 0) finish(resolve, stdout);
      else finish(reject, new Error(`cursor-agent exited ${code}: ${stderr.slice(0, 300)}`));
    });
  });
}

// -----------------------------------------------------------------------------
// JSON extraction helpers (robust against fences / prose around the object)
// -----------------------------------------------------------------------------
/** Return the first balanced {...} substring, ignoring braces inside strings. */
function sliceBalancedJson(s) {
  if (typeof s !== 'string') return null;
  const start = s.indexOf('{');
  if (start < 0) return null;
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < s.length; i++) {
    const c = s[i];
    if (inStr) {
      if (esc) esc = false;
      else if (c === '\\') esc = true;
      else if (c === '"') inStr = false;
    } else if (c === '"') inStr = true;
    else if (c === '{') depth++;
    else if (c === '}') {
      depth--;
      if (depth === 0) return s.slice(start, i + 1);
    }
  }
  return null;
}

function parseJsonLoose(s) {
  if (typeof s !== 'string') return null;
  try {
    return JSON.parse(s);
  } catch {
    const sliced = sliceBalancedJson(s);
    if (!sliced) return null;
    try {
      return JSON.parse(sliced);
    } catch {
      return null;
    }
  }
}

// -----------------------------------------------------------------------------
// think
// -----------------------------------------------------------------------------
/**
 * @param {string} text  user command
 * @param {object} state compact body state from the client
 * @returns {Promise<object>} a normalized Action (never throws)
 */
export async function think(text, state) {
  const prompt = buildPrompt(text, state);
  try {
    const stdout = await runCursorAgent(prompt, sessionId);

    const envelope = parseJsonLoose(stdout);
    if (!envelope) throw new Error('could not parse cursor-agent envelope');
    if (envelope.session_id) sessionId = envelope.session_id;
    if (envelope.is_error) throw new Error(`brain error: ${envelope.subtype || 'unknown'}`);

    const resultStr =
      typeof envelope.result === 'string' ? envelope.result : JSON.stringify(envelope.result ?? '');
    const inner = parseJsonLoose(resultStr);
    if (!inner) throw new Error('could not parse Action JSON from result');

    return normalizeAction(inner);
  } catch (err) {
    console.warn(`[brain] cursor-agent failed (${err.message}); using fallback`);
    sessionId = null; // avoid resuming a possibly-bad session
    return normalizeAction(fallback(text, state));
  }
}

// -----------------------------------------------------------------------------
// fallback — deterministic, keyword-based safety net (NOT the real brain).
// -----------------------------------------------------------------------------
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
