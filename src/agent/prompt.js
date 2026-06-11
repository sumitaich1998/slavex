// =============================================================================
// agent/prompt.js  —  PORTABLE prompt builder (browser AND node)
// =============================================================================
// Ported from the old server-only `server/brainPrompt.js`. Same sections, same
// Action schema, same "output ONE minified JSON" rule, same posture/surfaces
// guidance and progressive-disclosure skill injection — but it takes the skill
// catalog as INPUT (it never reads the filesystem) so it runs in the browser.
//
// It exposes:
//   * buildSystemPrompt(state, skills)  — the full instruction block (role,
//       convention, joints, schema, rules, examples, skills, locations, state).
//   * buildMessages(text, state, skills) — OpenAI-style chat messages:
//       [ {role:'system', content: <instructions>}, {role:'user', content: cmd} ].
//   * buildPrompt(text, state, skills)   — the legacy single-string prompt
//       (system block + the user command appended), kept for parity/testing.
//   * buildSkillsSection(text, skills)   — exported so prompt size can be measured.
// =============================================================================

import { CONVENTION, JOINT_NAMES, CALIBRATION_POSES } from '../character/rig.js';
import {
  selectSkills,
  expandSubskills,
  buildCatalog,
  getSkillCatalog,
  ALWAYS_ON_SKILL,
} from './skills.js';

const j = (obj) => JSON.stringify(obj);

// -----------------------------------------------------------------------------
// Skills section — PROGRESSIVE DISCLOSURE (scales to 900+ skills). See skills.js.
// We always show a bounded CATALOG of EVERY skill, then inject the FULL BODY of
// only the few skills selectSkills() ranks highest for THIS command, PLUS the
// ATOMIC subskills those composites declare. Bodies are capped by count AND a
// total character budget; the catalog is bounded by skills.js#CATALOG_BUDGET.
// -----------------------------------------------------------------------------
const MAX_PRIMARY_SKILLS = 5; // top-ranked composite/atomic bodies to inject first
const MAX_BODY_SKILLS = 8; // HARD cap on TOTAL injected bodies (primaries + subskills + balance)
const BODY_BUDGET = 9000; // ...AND a total injected-body character budget

/** Full injected body for a relevant skill, labelled with its category. */
function renderBody(s, kind) {
  const cat = s.category ? ` [${s.category}]` : '';
  const tag = kind === 'subskill' ? ' (atomic building block)' : '';
  return `--- SKILL: ${s.name}${cat}${tag} ---\n${s.body}`;
}

function truncateBody(text, max) {
  // Defensive only: the sole call site already guards body.length > budget, so
  // the early return is unreachable via any input (kept for future call sites).
  /* v8 ignore next */
  if (text.length <= max) return text;
  return `${text.slice(0, Math.max(0, max - 16)).trimEnd()}\n… (truncated)`;
}

/**
 * Build the SKILLS section: a full compact catalog + bounded relevant bodies.
 * @param {string} text   the user's command
 * @param {Array<object>} skills  the in-memory library (defaults to the registry)
 * @returns {string}
 */
export function buildSkillsSection(text, skills = getSkillCatalog()) {
  const all = Array.isArray(skills) ? skills : [];
  if (!all.length) return '';

  // Catalog: EVERY skill, adaptively compacted to stay bounded at 900+ skills.
  const catalog = buildCatalog(all);

  // Bodies: the most relevant skills FIRST, then the ATOMIC subskills those
  // composites declare (composition) — all bounded by count AND character budget.
  let selected = [];
  try {
    selected = selectSkills(all, text, { max: MAX_PRIMARY_SKILLS });
  } catch {
    selected = [];
  }

  const balance = selected.find((s) => s.name === ALWAYS_ON_SKILL) || null;
  const primaries = selected.filter((s) => s.name !== ALWAYS_ON_SKILL);

  // COMPOSITION: resolve the atomic building blocks referenced by the selected
  // composites (deduped; never re-including a primary or the always-on modifier).
  let subskillObjs = [];
  try {
    subskillObjs = expandSubskills(all, primaries, {
      exclude: balance ? new Set([balance.name]) : undefined,
    });
  } catch {
    subskillObjs = [];
  }

  // Reserve room for the always-on posture modifier so it's never trimmed out.
  const balanceBody = balance ? renderBody(balance) : '';
  let budget = BODY_BUDGET - balanceBody.length;
  let slots = MAX_BODY_SKILLS - (balance ? 1 : 0);

  // Ordering: the TOP match first, then the ATOMIC building blocks composed by the
  // top COMPOSITE, then the remaining primaries, then any other resolved subskills.
  const topComposite = primaries.find((s) => s.subskills && s.subskills.length) || null;
  const topSubNames = new Set((topComposite && topComposite.subskills) || []);
  const topSubs = subskillObjs.filter((s) => topSubNames.has(s.name));
  const restSubs = subskillObjs.filter((s) => !topSubNames.has(s.name));
  const candidates = [
    ...(primaries[0] ? [{ s: primaries[0], kind: 'primary' }] : []),
    ...topSubs.map((s) => ({ s, kind: 'subskill' })),
    ...primaries.slice(1).map((s) => ({ s, kind: 'primary' })),
    ...restSubs.map((s) => ({ s, kind: 'subskill' })),
  ];

  const chosen = [];
  for (const { s, kind } of candidates) {
    if (slots <= 0) break;
    let body = renderBody(s, kind);
    if (body.length > budget) {
      // Always inject at least the single most relevant PRIMARY skill (truncated
      // if huge); skip the rest — the model still sees them in the catalog.
      if (chosen.length === 0 && kind === 'primary' && budget > 400) {
        body = truncateBody(body, budget);
      } else {
        continue;
      }
    }
    chosen.push(body);
    budget -= body.length;
    slots -= 1;
  }
  if (balanceBody) chosen.push(balanceBody);

  const details = chosen.join('\n\n');

  return `
MOTION SKILLS — reusable motions you COMPOSE to build the Action. A single command often needs several (e.g. "point up" = move-arm + move-hand-and-fingers). Skills are LAYERED: ATOMIC skills move one body part/primitive (move-arm, move-leg, move-torso, …); COMPOSITE skills (dances, sports, exercises, whole-body gestures, navigation) are built FROM those atomics and list them under "Composes". The CATALOG lists EVERY available skill so you know what exists; full step-by-step guidance (exact joints + example angles) is shown only for the skills most relevant to THIS command, together with the atomic building blocks they compose. If a fitting skill is only in the catalog, infer it from its name/category and the conventions above — and prefer a specific named skill over a generic one when both fit.

SKILL CATALOG (your motion vocabulary — name [category]; descriptions shown when the library is small, otherwise compacted and grouped by category to stay bounded as the library grows):
${catalog}

RELEVANT SKILL DETAILS (full guidance for the skills closest to this command, plus the atomic building blocks they compose):
${details}
`;
}

// -----------------------------------------------------------------------------
// Worked examples (command -> Action), derived from the locked calibration poses
// so the brain's outputs stay consistent with what the rig actually renders.
// -----------------------------------------------------------------------------
function workedExamples() {
  return [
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
      // POSTURE: lie on the floor — set "posture" and let the engine ground the
      // body flat on the floor. NO root.y, NO moveTo (the floor is the support).
      cmd: 'lie down on the floor',
      action: { durationMs: 1400, posture: 'lieBack', say: 'Lying down.' },
    },
    {
      // POSTURE: sit on the floor — engine grounds the pelvis on the floor.
      cmd: 'sit on the floor',
      action: { durationMs: 1100, posture: 'sitFloor', say: 'Getting comfy.' },
    },
    {
      // POSTURE + SURFACE: stand ON the table — "standOn" + the standable surface
      // from state.surfaces; the engine lifts the feet onto its top (no root.y).
      cmd: 'stand on the table',
      action: { durationMs: 2200, posture: 'standOn', moveTo: { target: 'tableTop' }, say: 'Up I go!' },
    },
    {
      cmd: 'walk to the kitchen',
      action: { durationMs: 2500, moveTo: { target: 'kitchen' }, say: 'On my way to the kitchen.' },
    },
    {
      // Bare "walk"/"walk forward": translate a few meters ahead in the current
      // facing (here position {x:0,z:0}, faceDeg 0 => forward is +Z). NEVER a leg
      // "sequence" — that flaps the legs in place without moving.
      cmd: 'walk forward (state.position {x:0,z:0}, faceDeg:0)',
      action: { durationMs: 2400, moveTo: { x: 0, z: 2.5 }, say: 'Walking forward.' },
    },
    {
      cmd: 'point your left index finger downward',
      action: { durationMs: 700, pose: CALIBRATION_POSES.point_down_left_index, say: 'Pointing down.' },
    },
    {
      // RELATIVE / INCREMENTAL edit — READ state.pose and adjust from the CURRENT
      // angle, don't reset from scratch.
      cmd: 'raise it higher (state.pose has RightUpperArm:[0,0,60])',
      action: { durationMs: 600, pose: { RightUpperArm: [0, 0, 85] }, say: 'Higher!' },
    },
    {
      // "the other arm" — MIRROR the last change to the opposite side (Left<->Right),
      // negating the sideways (z) component (left up = -90, right up = +90).
      cmd: 'now raise the other arm too (state.pose has RightUpperArm:[0,0,85])',
      action: { durationMs: 600, pose: { LeftUpperArm: [0, 0, -85] }, say: 'Both up!' },
    },
  ];
}

/**
 * Build the SYSTEM prompt: every instruction the brain needs EXCEPT the specific
 * user command (which is the user turn in buildMessages). Includes the live body
 * state so relative/incremental/undo commands have full context. `text` is used
 * ONLY to select the relevant skill bodies (progressive disclosure).
 * @param {string} text   the user's command (used for skill selection)
 * @param {object} state  compact body state from PoseEngine.getStateSummary()
 * @param {Array<object>} skills  the in-memory library (defaults to the registry)
 * @returns {string}
 */
export function buildSystemPrompt(text, state, skills = getSkillCatalog()) {
  const locations = (state && Array.isArray(state.locations) && state.locations.length
    ? state.locations
    : ['center']
  ).join(', ');

  const exampleText = workedExamples().map((e) => `- "${e.cmd}"\n  ${j(e.action)}`).join('\n');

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
  "moveTo": { "target": "<locationName>", "x": number, "z": number, "faceDeg": number },  // WALK: target=named place/surface OR x,z=a point to walk to
  "posture": "stand|standOn|sit|sitFloor|kneel|crouch|lieBack|lieFront|lieSide",  // body posture; the ENGINE GROUNDS the body on its support (floor, or the moveTo.target surface) so it never floats/clips — do NOT also set root.y
  "root": { "x":n, "y":n, "z":n, "faceDeg":n },  // move/turn the whole body; y<0 lowers (only for ad-hoc dips WITHOUT a posture)
  "lookAt": [x,y,z]
}

RULES:
- Output ONE valid MINIFIED JSON object. NO markdown, NO code fences, NO prose before or after.
- Angles are in DEGREES, clamped to [-180,180]. Only include joints you intend to change.
- Prefer "pose" for static postures, "sequence" for repeated/animated motions, "moveTo" for going to a place.
- WALKING ALWAYS TRANSLATES THE BODY — use "moveTo", NEVER a leg-lifting "sequence". The engine generates the step cycle automatically while traveling; a leg/knee "sequence" only flaps the legs in place and is WRONG for "walk".
  - Named place ("walk to the kitchen") -> moveTo:{"target":"<one of AVAILABLE LOCATIONS>"}.
  - Bare/forward walk ("walk", "walk around", "walk forward", "walk a few steps", "pace") -> walk a few meters ahead of the CURRENT position in the CURRENT facing. With state.position {x,z} and state.faceDeg (0=+Z, 90=+X): x'=x+sin(faceDeg)*d, z'=z+cos(faceDeg)*d (d~2.5), then moveTo:{"x":x',"z":z'}.
  - Only use a leg "sequence" when the command EXPLICITLY says to stay put ("march in place", "in place", "on the spot").
- POSTURE & SURFACES (PREFERRED for lying / sitting on the floor / standing on things / getting onto furniture): set "posture" and let the ENGINE GROUND the body on its support so it never floats or clips. NEVER hand-set root.y for a posture — the engine owns the height/tilt.
  - Lie on the FLOOR: "posture":"lieBack" (face up), "lieFront" (face down) or "lieSide" — NO moveTo. Add a "pose" only to shape the limbs (spread arms/legs, curl up, etc.).
  - Sit on the FLOOR: "posture":"sitFloor". Kneel: "posture":"kneel". Crouch: "posture":"crouch". (In-place floor postures take NO moveTo.)
  - Sit on a SEAT: "posture":"sit" + moveTo:{"target":"<a sit anchor from state.surfaces, e.g. couchSeat / diningChair / deskChair / stool / toiletSeat>"}.
  - Stand ON something: "posture":"standOn" + moveTo:{"target":"<a standable surface from state.surfaces, e.g. tableTop / counterTop / islandTop / deskTop / coffeeTableTop / bedTop / couchTop / stoolTop>"}.
  - Lie on a BED: "posture":"lieBack" (or lieFront/lieSide) + moveTo:{"target":"bedLie"}.
  - Get UP / back to standing: "posture":"stand" (the engine grounds the feet on the floor and clears any lying tilt) — also drops the body off a surface back to the floor.
  - SURFACES come from state.surfaces: each is {name, kind:'stand'|'sit'|'lie', topHeight, x, z}. Pick one whose kind matches what you're doing; the engine settles the body onto its top.
- FURNITURE (legacy in-place path, still valid): the CURRENT BODY STATE may also include "seats" and/or "beds" (named furniture you can sit or lie on). To sit on / lie on a named piece without "posture", emit moveTo:{"target":"<that furniture name>"} TOGETHER WITH the sitting/lying pose — the engine places the body on the furniture. Do NOT sit/lie in place when a piece of furniture is named; only sit in place (lower root.y) when no furniture is named AND you are not using "posture".
- RELATIVE / INCREMENTAL / UNDO / REPEAT / "OTHER SIDE" commands — USE THE MEMORY in CURRENT BODY STATE. It carries "pose" (the EXACT current local-euler angle of every non-rest joint), "currentAction" (what it is doing now), "atRest" (true when neutral), and "history" (your last few commands + results, oldest first). Build ON TOP of the current state; do NOT restart from rest:
  - "raise/lift it higher", "lower it", "more", "a bit", "further": find the relevant joint in "pose" and ADJUST its CURRENT angle in the requested direction (e.g. raising the right arm = move RightUpperArm toward +90 overhead from its current value, lowering = back toward its rest); emit ONLY the joint(s) that change.
  - "the other arm/leg/hand/side", "now the other one", "same with the left": MIRROR the most recent change onto the OPPOSITE-side joint (Left<->Right), negating the sideways (z) component as the worked examples show.
  - "turn the other way" / "turn around": set root.faceDeg to the current faceDeg + 180.
  - "do that again", "repeat", "same thing", "one more time": re-issue the action implied by the most recent relevant "history" entry.
  - "undo", "go back", "never mind": revert toward the PREVIOUS state — set the changed joints back toward their pre-change values, or to REST to neutralize. "go back to standing" / "stand" / "get up" / "back to rest" => emit the REST pose for the affected joints with root.y:0 (and no pitch) to un-sit / un-lie.
- Keep motions physically plausible (don't break joints past human limits).
- Use the worked examples as the ground truth for what angle numbers produce what posture.

WORKED EXAMPLES (command -> Action):
${exampleText}
${buildSkillsSection(text, skills)}
AVAILABLE LOCATIONS: ${locations}

CURRENT BODY STATE — your live working memory; READ IT before answering relative/incremental/undo/repeat commands. Fields: "pose" = the EXACT current LOCAL euler angles (deg) of every NON-REST joint (joints not listed are at REST); "atRest" = true when fully neutral; "currentAction" = what you are doing now; "history" = your last few commands as {cmd,result} (oldest first); "posture" = the CURRENT posture (stand/standOn/sit/sitFloor/kneel/crouch/lieBack/lieFront/lieSide); "surfaces" = the occupiable surfaces you can stand on / sit on / lie on, each {name,kind:'stand'|'sit'|'lie',topHeight,x,z}; plus "position"{x,z}, "faceDeg", "room", "seats"/"beds", "lastSay":
${j(state || {})}

Respond with ONLY the JSON Action object.`;
}

/**
 * OpenAI-style chat messages: a system turn (instructions + state) and a user
 * turn (the raw command). This is what callLLM() consumes.
 * @param {string} text   the user's command
 * @param {object} state  compact body state
 * @param {Array<object>} skills  the in-memory library (defaults to the registry)
 * @returns {Array<{role:string, content:string}>}
 */
export function buildMessages(text, state, skills = getSkillCatalog()) {
  const system = buildSystemPrompt(text, state, skills);
  return [
    { role: 'system', content: system },
    { role: 'user', content: `USER COMMAND: "${String(text || '').replace(/"/g, "'")}"` },
  ];
}

/**
 * Legacy single-string prompt (system block + the user command appended). Kept so
 * any single-prompt consumer/test sees the exact original layout.
 * @param {string} text
 * @param {object} state
 * @param {Array<object>} skills
 * @returns {string}
 */
export function buildPrompt(text, state, skills = getSkillCatalog()) {
  const system = buildSystemPrompt(text, state, skills);
  return `${system}

USER COMMAND: "${String(text || '').replace(/"/g, "'")}"

Respond with ONLY the JSON Action object:`;
}
