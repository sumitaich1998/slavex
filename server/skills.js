// =============================================================================
// skills.js  —  loads project-scoped human-motion Skills (agentskills.io format)
// =============================================================================
// Skills are the brain's MOTION LIBRARY. Each one lives at
// `.cursor/skills/<name>/SKILL.md` and teaches the brain how to pose/move one
// part of the body (or a whole behaviour) in the rig's exact joint convention.
//
// This module is built to SCALE: a library of 100+ skills must make the brain
// MORE accurate without making it SLOWER. We achieve that with "progressive
// disclosure" (see brainPrompt.js): we always show the model a cheap one-line
// CATALOG of every skill, but inject the FULL body of only the few skills that
// score highest for the current command. `loadSkills()` reads + caches the
// library; `selectSkills(text)` ranks it. Neither ever throws.
//
// -----------------------------------------------------------------------------
// SKILL TEMPLATE / STANDARD  (every skill — old and new — MUST follow this)
// -----------------------------------------------------------------------------
// A skill is a folder `.cursor/skills/<name>/` containing one `SKILL.md`:
//
//   ---
//   name: <lowercase-hyphenated id; MUST match the folder name>   # e.g. move-arm, jumping-jacks
//   description: >
//     Third-person "WHAT it does + WHEN to use it", packed with the trigger
//     words/synonyms a user might say. This is the text the selector scores and
//     the line shown in the catalog, so make it specific and keyword-rich.
//   category: <ONE of: locomotion, furniture, gesture, upper-body, lower-body,
//              head, torso, action, sport, dance, exercise, emotive, posture>
//   disable-model-invocation: true   # our prompt injects skills explicitly and
//                                    # boundedly; this stops cursor-agent from
//                                    # auto-loading EVERY skill (which would bloat
//                                    # and slow the prompt). Our catalog/bodies are
//                                    # authoritative.
//   # triggers: roundhouse, snap kick, front kick   # OPTIONAL extra trigger words
//   #                                                # (comma-separated) to sharpen
//   #                                                # selection beyond the description.
//   # subskills: [move-arm, move-torso]             # OPTIONAL composition: the ATOMIC
//   #                                                # primitives this COMPOSITE skill is
//   #                                                # built from. When this skill is
//   #                                                # injected, the loader also pulls in
//   #                                                # these atomics' bodies (deduped,
//   #                                                # bounded) so the brain sees the
//   #                                                # building blocks. See MODULAR STANDARD.
//   ---
//
//   # <name>
//
//   <1-3 sentences: which EXACT rig joints this uses and the angle convention
//   (ABSOLUTE local euler degrees [x,y,z], applied XYZ). Keep it concise.>
//
//   ## Recipes / Worked Actions
//   - "<example command>" -> {"durationMs":700,"pose":{"<Joint>":[x,y,z]}}
//   ...one or more MINIFIED-JSON example Actions using real joint names...
//
//   ## Limits & posture
//   <joint ranges; defer the cross-cutting checks to balance-and-posture>
//
// Notes:
//   * Keep the BODY concise — it's only injected when the skill is most relevant,
//     and there is a global injected-body budget. Front-load the exact joint
//     names and a couple of copy-pasteable example Actions.
//   * The same template is documented for authors in `.cursor/skills/README.md`.
// =============================================================================
//
// -----------------------------------------------------------------------------
// MODULAR STANDARD  —  single-responsibility skills + composition
// -----------------------------------------------------------------------------
// The library is layered so it stays SMALL, accurate, and cheap to inject. Two
// kinds of skills, and a one-field composition mechanism, keep it that way:
//
//   ATOMIC skills (single responsibility) — the building blocks. Each owns ONE
//   joint group or ONE motion primitive and nothing else:
//     * Chain atomics (one joint GROUP): move-arm, move-leg,
//       move-hand-and-fingers, move-head-and-neck, move-torso.
//     * Locomotion / posture atomics: walk, turn-and-face, sit-and-stand,
//       balance-and-posture (always-on modifier).
//     * Micro-atomics (one DOF / primitive, used by many composites): bend-knees,
//       bend-elbow, rotate-wrist, shift-weight, plant-foot. Each micro-atomic is a
//       focused slice of a chain atomic and DEFERS to it for full detail.
//   Atomics declare NO `subskills` (they are leaves).
//
//   COMPOSITE skills (higher-level actions) — a dance/sport/exercise/whole-body
//   gesture/furniture/edge-case behaviour. A composite EXPLAINS itself in terms of
//   its atomic parts and DECLARES them via the `subskills:` frontmatter list (and
//   optionally a "Composes: ..." note in the body). It still ends with a final,
//   copy-pasteable example Action.
//
// Composition keeps the always-on CATALOG (names+descriptions of EVERY skill)
// cheap while making the INJECTED set richer: when a composite is selected for a
// command, `expandSubskills()` also resolves its referenced atomics' bodies
// (deduped, ONE level deep, hard-bounded by brainPrompt.js) so the brain sees both
// the high-level recipe AND the primitives it is made of. We deliberately do NOT
// explode into thousands of flat skills — that would bloat the catalog and dilute
// selection. A few dozen good composites over a handful of crisp atomics is the goal.
// -----------------------------------------------------------------------------

import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

// .cursor/skills lives at the repo root; this file lives in server/.
const SKILLS_DIR = fileURLToPath(new URL('../.cursor/skills/', import.meta.url));

// The valid `category` values (kept here as the single source of truth so authors
// and tooling agree). Unknown categories are tolerated (kept as-is) — never throw.
export const SKILL_CATEGORIES = [
  'locomotion', 'furniture', 'gesture', 'upper-body', 'lower-body', 'head',
  'torso', 'action', 'sport', 'dance', 'exercise', 'emotive', 'posture',
];

// The cross-cutting posture/sanity skill is ALWAYS selected: it constrains every
// physical action (feet grounded, joint limits, balance) so it must always reach
// the model regardless of the command.
export const ALWAYS_ON_SKILL = 'balance-and-posture';

// Default number of full skill bodies to surface for a command. The prompt layer
// (brainPrompt.js) additionally enforces a total injected-body character budget.
const DEFAULT_MAX_SELECT = 5;

// A skill must score at least this much (besides the always-on modifier) to be
// considered relevant. Keeps unrelated skills out of the injected bodies.
const MIN_SCORE = 2;

// Skills change rarely and reading them is the slow part of building a prompt, so
// cache after the first successful load. Set BRAIN_SKILLS_NOCACHE=1 to disable
// (the verify script does this so it reflects skills written while it runs).
let cache = null;

// Precomputed per-skill search index, stored under a Symbol so it never shows up
// in JSON.stringify of a skill object (and so it travels with the cached object).
const INDEX = Symbol('skillIndex');

// -----------------------------------------------------------------------------
// Curated synonyms for the built-in primitives. New skills do NOT need an entry
// here — their `description` (and optional `triggers:` frontmatter) carry their
// trigger words — but for the core primitives these synonyms sharpen selection.
// -----------------------------------------------------------------------------
const BASE_TRIGGERS = {
  'move-arm': ['arm', 'elbow', 'shoulder', 'forearm', 'bicep', 'shrug', 'reach', 'wave', 'clap', 'hug', 'punch', 'throw', 'raise', 'lift', 'lower', 'point', 'aim', 'overhead', 'stretch', 'flex', 't-pose', 'cross arms'],
  'move-hand-and-fingers': ['finger', 'thumb', 'fist', 'point', 'grab', 'grip', 'gesture', 'hand', 'wrist', 'knuckle', 'count', 'peace', 'victory', 'thumbs up', 'thumbs-up', 'ok sign', 'open hand', 'close', 'wave', 'clench'],
  'move-leg': ['leg', 'knee', 'thigh', 'hip', 'kick', 'squat', 'crouch', 'kneel', 'lunge', 'stomp', 'stamp', 'foot', 'feet', 'ankle', 'toe', 'step'],
  'move-head-and-neck': ['head', 'neck', 'look', 'glance', 'nod', 'shake', 'tilt', 'watch', 'gaze', 'chin', 'face toward', 'look up', 'look down', 'look left', 'look right'],
  'move-torso': ['torso', 'waist', 'spine', 'back', 'bend', 'bow', 'lean', 'hunch', 'slouch', 'twist', 'chest', 'straighten'],
  walk: ['walk', 'go to', 'move to', 'head to', 'come here', 'come over', 'approach', 'wander', 'march', 'pace', 'jog', 'run', 'step', 'forward', 'stroll', 'strut'],
  'turn-and-face': ['turn', 'spin', 'rotate', 'face', 'about-face', 'around', 'pivot', 'swivel'],
  'sit-and-stand': ['sit', 'seat', 'sit down', 'take a seat', 'have a seat', 'sit on', 'stand', 'stand up', 'get up', 'rise', 'lie', 'lie down', 'lay down', 'recline'],
  'balance-and-posture': ['balance', 'posture', 'steady', 'stable', 'relax', 'rest', 'reset', 'stance', 'still', 'neutral'],
};

// Generic words that carry no skill-discriminating signal. Note: "move" is here
// because EVERY primitive's name starts with it; locomotion verbs like "go" are
// matched via curated triggers instead, so they can be dropped as bare tokens.
const STOPWORDS = new Set([
  'a', 'an', 'the', 'to', 'and', 'or', 'of', 'with', 'for', 'on', 'in', 'at', 'by', 'as',
  'it', 'its', 'this', 'that', 'your', 'my', 'our', 'his', 'her', 'their', 'me', 'i',
  'you', 'we', 'they', 'please', 'can', 'could', 'would', 'will', 'shall', 'should',
  'do', 'does', 'did', 'done', 'go', 'goes', 'went', 'then', 'is', 'are', 'am', 'be',
  'been', 'being', 'not', 'no', 'so', 'make', 'making', 'made', 'put', 'puts', 'get',
  'gets', 'got', 'keep', 'keeps', 'let', 'lets', 'move', 'moves', 'moving', 'moved',
  'some', 'any', 'very', 'really', 'just', 'now', 'here', 'there', 'up', 'down', 'out',
  'off', 'left', 'right', 'side', 'one', 'both', 'little', 'bit', 'more', 'less', 'again',
]);

// -----------------------------------------------------------------------------
// Frontmatter / file parsing
// -----------------------------------------------------------------------------
/**
 * Tiny YAML-ish parser for the small frontmatter we control. Supports
 * `key: value`, quoted values, `key: >`/`|` folded/literal blocks, and simple
 * `- item` lists beneath a key. Good enough for our fields; never throws.
 * @param {string} block
 * @returns {Record<string,string>}
 */
function parseFrontmatter(block) {
  const out = {};
  if (!block) return out;
  const lines = block.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const m = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!m) continue;
    const key = m[1];
    let value = m[2];

    if (value === '>' || value === '|' || value === '>-' || value === '|-') {
      // Folded (>) or literal (|) block scalar: gather subsequent indented lines.
      const collected = [];
      while (i + 1 < lines.length && /^\s+\S/.test(lines[i + 1])) {
        collected.push(lines[++i].trim());
      }
      value = collected.join(value[0] === '>' ? ' ' : '\n');
    } else if (value === '') {
      // Possibly a YAML list: collect following `- item` lines (e.g. triggers).
      const items = [];
      while (i + 1 < lines.length && /^\s*-\s+\S/.test(lines[i + 1])) {
        items.push(lines[++i].replace(/^\s*-\s+/, '').trim());
      }
      if (items.length) value = items.join(', ');
    } else {
      value = value.trim();
      if (
        (value.startsWith('"') && value.endsWith('"') && value.length > 1) ||
        (value.startsWith("'") && value.endsWith("'") && value.length > 1)
      ) {
        value = value.slice(1, -1);
      }
    }
    out[key] = value;
  }
  return out;
}

/**
 * Split a SKILL.md into a structured skill. Frontmatter is the block between the
 * first two lines that are exactly "---". Tolerates missing/partial fields.
 * @param {string} raw  full file contents
 * @param {string} dirName  the skill directory name (used as a name fallback)
 * @returns {{name:string, description:string, category:string,
 *            disableModelInvocation:boolean, triggers:string[],
 *            subskills:string[], body:string}|null}
 */
function parseSkill(raw, dirName) {
  if (typeof raw !== 'string' || !raw.trim()) return null;

  const text = raw.replace(/\r\n/g, '\n');
  let frontmatter = '';
  let body = text;

  const fm = text.match(/^---\n([\s\S]*?)\n---\n?/);
  if (fm) {
    frontmatter = fm[1];
    body = text.slice(fm[0].length);
  }

  const meta = parseFrontmatter(frontmatter);
  const name = (meta.name || dirName || '').trim();
  if (!name) return null;

  const triggers = String(meta.triggers || '')
    .split(/[,;|]/)
    .map((t) => t.trim())
    .filter(Boolean);

  // `subskills` declares the ATOMIC primitives a COMPOSITE skill is built from.
  // Accept inline (`[move-arm, move-torso]`) or a YAML list (parseFrontmatter
  // joins those with ", "); strip brackets/quotes and split on separators.
  const subskills = String(meta.subskills || '')
    .replace(/[[\]]/g, ' ')
    .split(/[,;|]/)
    .map((t) => t.trim().replace(/^["']|["']$/g, ''))
    .filter(Boolean);

  return {
    name,
    description: (meta.description || '').trim(),
    category: (meta.category || '').trim().toLowerCase(),
    disableModelInvocation: /^true$/i.test(String(meta['disable-model-invocation'] || '').trim()),
    triggers,
    subskills,
    body: body.trim(),
  };
}

// -----------------------------------------------------------------------------
// loadSkills
// -----------------------------------------------------------------------------
/**
 * Read & parse every `.cursor/skills/<name>/SKILL.md`. Cached after first success.
 * Robust: a missing directory or a malformed file is skipped, never thrown.
 * @returns {Array<{name:string, description:string, category:string,
 *            disableModelInvocation:boolean, triggers:string[],
 *            subskills:string[], body:string}>}
 */
export function loadSkills() {
  if (cache && !process.env.BRAIN_SKILLS_NOCACHE) return cache;

  const skills = [];
  try {
    if (!existsSync(SKILLS_DIR)) return [];
    const entries = readdirSync(SKILLS_DIR, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const file = join(SKILLS_DIR, entry.name, 'SKILL.md');
      try {
        if (!existsSync(file)) continue;
        const parsed = parseSkill(readFileSync(file, 'utf8'), entry.name);
        if (parsed) {
          parsed[INDEX] = buildIndex(parsed);
          skills.push(parsed);
        }
      } catch {
        // Skip an unreadable/malformed skill rather than failing the whole load.
      }
    }
  } catch {
    return [];
  }

  skills.sort((a, b) => a.name.localeCompare(b.name));
  cache = skills;
  return skills;
}

// -----------------------------------------------------------------------------
// Tokenization + scoring (for selectSkills)
// -----------------------------------------------------------------------------
function escapeRegExp(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Crude, dependency-free stemmer: handles plural/-ing/-ed + doubled consonant. */
function stem(word) {
  let t = String(word).toLowerCase();
  if (t.length > 4 && t.endsWith('ing')) t = t.slice(0, -3);
  else if (t.length > 4 && t.endsWith('ed')) t = t.slice(0, -2);
  if (t.length > 3 && /([a-z])\1$/.test(t)) t = t.slice(0, -1); // squatt->squat, runn->run
  if (t.length > 3 && t.endsWith('s') && !t.endsWith('ss')) t = t.slice(0, -1); // arms->arm
  return t;
}

/** Turn a phrase into a Set of stemmed, de-noised tokens. */
function toTokenSet(str) {
  const set = new Set();
  for (const w of String(str || '').toLowerCase().split(/[^a-z0-9]+/)) {
    if (w.length < 2 || STOPWORDS.has(w)) continue;
    const s = stem(w);
    if (s.length >= 2 && !STOPWORDS.has(s)) set.add(s);
  }
  return set;
}

/** Precompute the searchable index for one skill. */
function buildIndex(skill) {
  const triggers = [];
  const seen = new Set();
  const add = (t) => {
    const v = String(t || '').toLowerCase().trim();
    if (v && !seen.has(v)) {
      seen.add(v);
      triggers.push(v);
    }
  };
  for (const t of BASE_TRIGGERS[skill.name] || []) add(t);
  for (const t of skill.triggers || []) add(t);

  return {
    nameSet: toTokenSet(skill.name.replace(/[-_]+/g, ' ')),
    fullName: String(skill.name).toLowerCase(),
    namePhrase: String(skill.name).replace(/[-_]+/g, ' ').toLowerCase().trim(),
    category: skill.category ? stem(skill.category) : '',
    descSet: toTokenSet(skill.description),
    triggers,
  };
}

/** True if `word` appears as a whole word in `haystack` (already lowercased). */
function wordHit(haystack, word) {
  try {
    return new RegExp(`\\b${escapeRegExp(word)}\\b`).test(haystack);
  } catch {
    return haystack.includes(word);
  }
}

/**
 * Score one skill against a command. Token overlap of the command vs the skill's
 * name (strong), category, description, and explicit trigger words. A handful of
 * substring/compound checks catch things like "moonwalk" ⊃ "walk".
 */
function scoreSkill(cmd, cmdSet, idx) {
  let score = 0;

  // Exact full-name hit is the strongest signal: it lets a SPECIFIC skill
  // (e.g. "squat", "moonwalk", "push-up") outrank generic primitives.
  if (idx.fullName && wordHit(cmd, idx.fullName)) score += 4;
  else if (idx.namePhrase && idx.namePhrase !== idx.fullName && cmd.includes(idx.namePhrase)) score += 4;

  // Name tokens are the next strongest signal (e.g. "squat" -> a "squat" skill).
  for (const t of idx.nameSet) if (cmdSet.has(t)) score += 3;

  // Category match (e.g. "dance" command vs category:dance).
  if (idx.category && cmdSet.has(idx.category)) score += 2;

  // Explicit / curated trigger words.
  for (const p of idx.triggers) {
    if (!p) continue;
    if (p.includes(' ')) {
      if (cmd.includes(p)) score += 2; // multi-word phrase, e.g. "go to"
    } else if (wordHit(cmd, p)) {
      score += 2; // whole-word match, e.g. "walk"
    } else if (p.length >= 4) {
      // Compound: a command token CONTAINS the trigger, e.g. "moonwalk" ⊃ "walk".
      const ps = stem(p);
      for (const ct of cmdSet) {
        if (ct.length > ps.length && ct.includes(ps)) {
          score += 2;
          break;
        }
      }
    }
  }

  // Description overlap (capped so a long description can't dominate).
  let descHits = 0;
  for (const t of idx.descSet) if (cmdSet.has(t)) descHits++;
  score += Math.min(descHits, 4);

  // Name compound for skills without curated triggers (new library skills).
  for (const nt of idx.nameSet) {
    if (nt.length < 4) continue;
    for (const ct of cmdSet) {
      if (ct !== nt && (ct.includes(nt) || nt.includes(ct))) {
        score += 1;
        break;
      }
    }
  }

  return score;
}

// -----------------------------------------------------------------------------
// selectSkills
// -----------------------------------------------------------------------------
/**
 * Rank the whole library against a command and return the most relevant skills.
 * Scales to any library size: scoring is O(#skills) over tiny token sets, and the
 * result is bounded by `max` (so the prompt's injected bodies stay bounded too).
 *
 * The cross-cutting `balance-and-posture` skill is ALWAYS included. When nothing
 * else scores above threshold, ONLY that modifier is returned (we deliberately do
 * NOT fall back to "all skills" — the catalog already tells the model they exist).
 *
 * @param {string} text  the user's command
 * @param {{max?:number}} [opts]  max number of scored skills (default 5); the
 *   always-on modifier may be added on top.
 * @returns {Array<object>} selected skill objects (a subset of loadSkills()),
 *   highest-scoring first.
 */
export function selectSkills(text, opts = {}) {
  const max =
    Number.isFinite(opts.max) && opts.max > 0 ? Math.floor(opts.max) : DEFAULT_MAX_SELECT;

  const skills = loadSkills();
  if (!skills.length) return [];

  const balance = skills.find((s) => s.name === ALWAYS_ON_SKILL) || null;
  const cmd = String(text || '').toLowerCase().trim();

  // No command -> just the always-on modifier (catalog still lists everything).
  if (!cmd) return balance ? [balance] : [];

  const cmdSet = toTokenSet(cmd);
  const scored = [];
  for (const s of skills) {
    if (s === balance) continue; // added unconditionally below
    const idx = s[INDEX] || buildIndex(s);
    const score = scoreSkill(cmd, cmdSet, idx);
    if (score >= MIN_SCORE) scored.push({ s, score });
  }

  // Highest score first; ties broken by name for deterministic prompts.
  scored.sort((a, b) => b.score - a.score || a.s.name.localeCompare(b.s.name));

  const picked = scored.slice(0, max).map((x) => x.s);
  if (balance && !picked.includes(balance)) picked.push(balance);
  return picked;
}

// -----------------------------------------------------------------------------
// expandSubskills  —  composition / referenced-subskill resolution
// -----------------------------------------------------------------------------
/**
 * Resolve the ATOMIC subskills referenced (via the `subskills:` frontmatter) by a
 * set of already-selected skills. Returns the referenced skill objects that are
 * NOT already in `selected`, de-duplicated and in declaration order.
 *
 * This is the COMPOSITION mechanism: a COMPOSITE skill (e.g. `moonwalk`) lists the
 * primitives it is built from (e.g. `move-leg`, `balance-and-posture`), and when
 * that composite is injected for a command we ALSO surface those primitives so the
 * brain sees the building blocks — without paying for them in the always-on
 * catalog. brainPrompt.js treats these as lower-priority "bonus" bodies and keeps
 * the whole injected set hard-bounded (count + character budget).
 *
 * Resolution is ONE level deep: atomics are leaves (they declare no subskills),
 * which keeps the result small and bounded. Unknown names are skipped (never throws).
 *
 * @param {Array<object>} selected  skill objects (e.g. from selectSkills)
 * @param {{exclude?:Set<string>}} [opts]  extra names to treat as already-included
 * @returns {Array<object>} de-duplicated subskill objects (a subset of loadSkills())
 */
export function expandSubskills(selected, opts = {}) {
  const list = Array.isArray(selected) ? selected : [];
  if (!list.length) return [];

  const all = loadSkills();
  if (!all.length) return [];
  const byName = new Map(all.map((s) => [s.name, s]));

  // Treat the already-selected skills (and any explicit excludes) as "seen" so we
  // never duplicate a body that's already being injected.
  const seen = new Set(opts.exclude instanceof Set ? [...opts.exclude] : []);
  for (const s of list) if (s && s.name) seen.add(s.name);

  const out = [];
  for (const s of list) {
    const subs = s && Array.isArray(s.subskills) ? s.subskills : [];
    for (const name of subs) {
      if (!name || seen.has(name)) continue;
      const sub = byName.get(name);
      if (!sub) continue; // referenced atomic doesn't exist — skip safely
      seen.add(name);
      out.push(sub);
    }
  }
  return out;
}

// -----------------------------------------------------------------------------
// buildCatalog  —  the ALWAYS-ON skill vocabulary, HARD-bounded (scales to 900+)
// -----------------------------------------------------------------------------
// Every prompt lists the WHOLE motion vocabulary so the brain knows what it can
// compose — but that list must stay CHEAP as the library grows into the many
// hundreds. So the catalog is hard-capped at CATALOG_BUDGET characters and
// DEGRADES GRACEFULLY as the library grows:
//   T1  "name [category]: short description"      (small library — richest)
//   T2  "name [category]"                          (medium — drop descriptions)
//   T3  grouped by category, ALL names + counts    (large — drop per-skill lines)
//   T4  grouped by category, names per category CAPPED with "…+N more"  (900+)
// At T4 the budget is SHARED ACROSS CATEGORIES so EVERY category survives (we
// never truncate whole categories off the end); a final line-boundary cut is the
// absolute backstop. This keeps a full buildPrompt bounded no matter the size.
export const CATALOG_BUDGET = 6000;

/** First sentence of a description, hard-capped, so catalog lines stay short. */
function shortDescription(desc, max) {
  const d = String(desc || '').replace(/\s+/g, ' ').trim();
  if (!d) return '(no description)';
  const m = d.match(/^(.{0,200}?[.!?])(\s|$)/);
  let out = m ? m[1] : d;
  if (out.length > max) out = `${out.slice(0, max - 1).trimEnd()}…`;
  return out;
}

/**
 * Render the bounded catalog of EVERY skill. Never throws; returns '' for empty.
 * @param {Array<object>} all     skill objects (e.g. from loadSkills())
 * @param {number} [budget]       max characters (defaults to CATALOG_BUDGET)
 * @returns {string}
 */
export function buildCatalog(all, budget = CATALOG_BUDGET) {
  const list = Array.isArray(all) ? all.filter(Boolean) : [];
  if (!list.length) return '';
  const cap = Number.isFinite(budget) && budget > 0 ? Math.floor(budget) : CATALOG_BUDGET;
  const cat = (s) => (s.category ? ` [${s.category}]` : '');

  // T1: rich — one line per skill with a short description.
  const detailed = list
    .map((s) => `- ${s.name}${cat(s)}: ${shortDescription(s.description, 140)}`)
    .join('\n');
  if (detailed.length <= cap) return detailed;

  // T2: compact — one line per skill, name + category only.
  const compact = list.map((s) => `- ${s.name}${cat(s)}`).join('\n');
  if (compact.length <= cap) return compact;

  // Group names by category (every skill represented from here down).
  const byCat = new Map();
  for (const s of list) {
    const c = s.category || 'other';
    if (!byCat.has(c)) byCat.set(c, []);
    byCat.get(c).push(s.name);
  }
  const cats = [...byCat.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  for (const [, names] of cats) names.sort();

  // T3: grouped — ALL names, grouped by category with a count.
  const groupedAll = cats.map(([c, names]) => `- ${c} (${names.length}): ${names.join(', ')}`).join('\n');
  if (groupedAll.length <= cap) return groupedAll;

  // T4: grouped + per-category cap so EVERY category survives the budget. Each
  // category gets a fair share of the budget and fills names until it's used.
  const share = Math.max(48, Math.floor(cap / Math.max(1, cats.length)));
  const lines = cats.map(([c, names]) => {
    const head = `- ${c} (${names.length}): `;
    const shown = [];
    let len = head.length;
    for (const n of names) {
      const add = (shown.length ? 2 : 0) + n.length; // ", " + name
      if (len + add + 12 > share) break; // reserve ~12 chars for the "…+N more"
      shown.push(n);
      len += add;
    }
    const more = names.length - shown.length;
    const tail = more > 0 ? `${shown.length ? ', ' : ''}…+${more} more` : '';
    return `${head}${shown.join(', ')}${tail}`;
  });
  let grouped = lines.join('\n');
  if (grouped.length > cap) {
    const cut = grouped.slice(0, cap);
    const nl = cut.lastIndexOf('\n');
    grouped = `${(nl > 0 ? cut.slice(0, nl) : cut).trimEnd()}\n- … (catalog truncated to stay within budget)`;
  }
  return grouped;
}
