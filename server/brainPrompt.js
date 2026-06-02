// =============================================================================
// brainPrompt.js  —  builds the prompt handed to cursor-agent (the "brain").
// =============================================================================
// The prompt teaches the model: its role, the rotation convention, the exact
// joint names, the Action JSON schema, a few worked examples (from the locked
// CALIBRATION_POSES), and the current body state. It must demand ONE minified
// JSON object as output.
// =============================================================================

import { CONVENTION, JOINT_NAMES, CALIBRATION_POSES } from '../src/character/rig.js';

const j = (obj) => JSON.stringify(obj);

/**
 * @param {string} text   the user's natural-language command
 * @param {object} state  compact body state from PoseEngine.getStateSummary()
 * @returns {string} the full prompt
 */
export function buildPrompt(text, state) {
  const locations = (state && Array.isArray(state.locations) && state.locations.length
    ? state.locations
    : ['center']
  ).join(', ');

  // Worked examples: command -> Action, derived from the locked calibration poses
  // so the brain's outputs stay consistent with what the rig actually renders.
  const examples = [
    {
      cmd: 'stand in a T-pose',
      action: { durationMs: 800, pose: CALIBRATION_POSES.tpose },
    },
    {
      cmd: 'raise both arms straight up',
      action: { durationMs: 700, pose: CALIBRATION_POSES.arms_up, say: 'Reaching up!' },
    },
    {
      cmd: 'wave your right hand',
      action: {
        durationMs: 1600,
        say: 'Hi there!',
        sequence: {
          loop: 2,
          frames: [
            { t: 0.0, pose: { RightUpperArm: [0, 0, -10], RightForearm: [0, 0, 90], RightHand: [0, 0, 0] } },
            { t: 0.5, pose: { RightForearm: [0, 0, 60], RightHand: [0, 0, 25] } },
            { t: 1.0, pose: { RightForearm: [0, 0, 90], RightHand: [0, 0, -25] } },
          ],
        },
      },
    },
    {
      cmd: 'sit down',
      action: { durationMs: 900, pose: CALIBRATION_POSES.sit, root: { y: -0.45 }, say: 'Taking a seat.' },
    },
    {
      cmd: 'walk to the kitchen',
      action: { durationMs: 2500, moveTo: { target: 'kitchen' }, say: 'On my way to the kitchen.' },
    },
    {
      cmd: 'point your left index finger downward',
      action: { durationMs: 700, pose: CALIBRATION_POSES.point_down_left_index, say: 'Pointing down.' },
    },
  ];

  const exampleText = examples.map((e) => `- "${e.cmd}"\n  ${j(e.action)}`).join('\n');

  return `You are the MOTOR CORTEX (the "brain") of a 3D humanoid character in a browser game.
Translate the user's natural-language command into a SINGLE strict JSON "Action" that poses and/or moves the body.
The character generalizes: there are NO hardcoded commands. Infer plausible, anatomically correct joint angles for ANY request.

${CONVENTION}

JOINT NAMES (use these EXACT names; omit any joint you don't want to change):
${JOINT_NAMES.join(', ')}

ACTION JSON SCHEMA (all fields optional except durationMs; output ONLY fields you need):
{
  "say": string,                       // a short line the character says (optional)
  "durationMs": number,                // transition time in ms (100..12000)
  "pose": { "<JointName>": [x,y,z] },  // ABSOLUTE local euler degrees per joint
  "sequence": {                        // for animations like waving/clapping
    "loop": true | number,             // true = loop forever, N = repeat N times
    "frames": [ { "t": 0..1, "pose": {..}, "root": { "x":n,"y":n,"z":n,"faceDeg":n } } ]
  },
  "moveTo": { "target": "<locationName>", "faceDeg": number },  // walk to a named place
  "root": { "x":n, "y":n, "z":n, "faceDeg":n },  // move/turn the whole body; y<0 lowers (e.g. sitting)
  "lookAt": [x,y,z]
}

RULES:
- Output ONE valid MINIFIED JSON object. NO markdown, NO code fences, NO prose before or after.
- Angles are in DEGREES, clamped to [-180,180]. Only include joints you intend to change.
- Prefer "pose" for static postures, "sequence" for repeated/animated motions, "moveTo" for going to a place.
- For movement, use moveTo with a target chosen from the AVAILABLE LOCATIONS below.
- Keep motions physically plausible (don't break joints past human limits).
- Use the worked examples as the ground truth for what angle numbers produce what posture.

WORKED EXAMPLES (command -> Action):
${exampleText}

AVAILABLE LOCATIONS: ${locations}

CURRENT BODY STATE: ${j(state || {})}

USER COMMAND: "${String(text || '').replace(/"/g, "'")}"

Respond with ONLY the JSON Action object:`;
}
