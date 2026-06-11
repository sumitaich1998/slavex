// =============================================================================
// agent/skills.js  —  PORTABLE skill catalog + selection (browser AND node)
// =============================================================================
// This is the brain's MOTION LIBRARY logic, ported from the old server-only
// `server/skills.js` so it runs UNCHANGED in the browser (Quest 3 WebXR) and in
// Node (the PC proxy). The key difference: this module is PURE — it never reads
// the filesystem. It operates on an IN-MEMORY array of skill objects:
//
//   { name, description, category, disableModelInvocation, triggers[],
//     subskills[], body }
//
// Where that array comes from is the host's job:
//   * Browser: fetch a prebuilt `skills.json` (see scripts/build-skills.js) and
//     call setSkillCatalog(arr).
//   * Node:    read `.cursor/skills/<name>/SKILL.md` from disk (see
//     server/skillsFs.js), parse with parseSkill() here, call setSkillCatalog().
//
// The selection/catalog algorithms (progressive disclosure) are identical to the
// original so prompt quality is unchanged. See prompt.js for how they're injected.
// Nothing here throws.
// =============================================================================

// The valid `category` values (single source of truth so authors + tooling
// agree). Unknown categories are tolerated (kept as-is) — never throw.
export const SKILL_CATEGORIES = [
  'locomotion', 'furniture', 'gesture', 'upper-body', 'lower-body', 'head',
  'torso', 'action', 'sport', 'dance', 'exercise', 'emotive', 'posture',
];

// The cross-cutting posture/sanity skill is ALWAYS selected: it constrains every
// physical action (feet grounded, joint limits, balance) so it must always reach
// the model regardless of the command.
export const ALWAYS_ON_SKILL = 'balance-and-posture';

// Default number of full skill bodies to surface for a command. The prompt layer
// (prompt.js) additionally enforces a total injected-body character budget.
const DEFAULT_MAX_SELECT = 5;

// A skill must score at least this much (besides the always-on modifier) to be
// considered relevant. Keeps unrelated skills out of the injected bodies.
const MIN_SCORE = 2;

// Per-skill search index cache. Keyed by the skill OBJECT (WeakMap) so it never
// mutates the skill (important: skills may be JSON-parsed and re-serialized) and
// is GC'd with it. Built lazily on first scoring.
const INDEX_CACHE = new WeakMap();

// -----------------------------------------------------------------------------
// In-memory catalog registry — the host populates this once at boot. think() and
// the prompt builder read it by default (callers may also pass skills explicitly).
// -----------------------------------------------------------------------------
let _catalog = [];

/** Install the in-memory skill catalog (array of parsed skill objects). */
export function setSkillCatalog(skills) {
  _catalog = Array.isArray(skills) ? skills.filter(Boolean) : [];
  return _catalog;
}

/** The currently-installed skill catalog (possibly empty; never null). */
export function getSkillCatalog() {
  return _catalog;
}

// -----------------------------------------------------------------------------
// Curated synonyms for the built-in primitives. New skills do NOT need an entry
// here — their `description` (and optional `triggers`) carry their trigger words —
// but for the core primitives these synonyms sharpen selection.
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

// Generic words that carry no skill-discriminating signal. "move" is here because
// EVERY primitive's name starts with it; locomotion verbs like "go" are matched
// via curated triggers instead, so they can be dropped as bare tokens.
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
// Frontmatter / file parsing (PURE — runs in node + browser). Used by the node FS
// loader and the prebuild script to turn a SKILL.md into a skill object.
// -----------------------------------------------------------------------------
/**
 * Tiny YAML-ish parser for the small frontmatter we control. Supports
 * `key: value`, quoted values, `key: >`/`|` folded/literal blocks, and simple
 * `- item` lists beneath a key. Good enough for our fields; never throws.
 * @param {string} block
 * @returns {Record<string,string>}
 */
export function parseFrontmatter(block) {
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
export function parseSkill(raw, dirName) {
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

/** Precompute the searchable index for one skill (cached in INDEX_CACHE). */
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
    nameSet: toTokenSet(String(skill.name).replace(/[-_]+/g, ' ')),
    fullName: String(skill.name).toLowerCase(),
    namePhrase: String(skill.name).replace(/[-_]+/g, ' ').toLowerCase().trim(),
    category: skill.category ? stem(skill.category) : '',
    descSet: toTokenSet(skill.description),
    triggers,
  };
}

/** Get (or lazily build + cache) the search index for a skill object. */
function getIndex(skill) {
  let idx = INDEX_CACHE.get(skill);
  if (!idx) {
    idx = buildIndex(skill);
    INDEX_CACHE.set(skill, idx);
  }
  return idx;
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
    // Defensive only: buildIndex()'s add() already filters falsy triggers, so this
    // guard is unreachable via any public input (kept for safety on future edits).
    /* v8 ignore next */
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
 * Rank a skill library against a command and return the most relevant skills.
 * Scales to any library size: scoring is O(#skills) over tiny token sets, and the
 * result is bounded by `max` (so the prompt's injected bodies stay bounded too).
 *
 * The cross-cutting `balance-and-posture` skill is ALWAYS included. When nothing
 * else scores above threshold, ONLY that modifier is returned (we deliberately do
 * NOT fall back to "all skills" — the catalog already tells the model they exist).
 *
 * @param {Array<object>} skills  the in-memory library (e.g. getSkillCatalog())
 * @param {string} text  the user's command
 * @param {{max?:number}} [opts]
 * @returns {Array<object>} selected skill objects (a subset of `skills`)
 */
export function selectSkills(skills, text, opts = {}) {
  const list = Array.isArray(skills) ? skills : [];
  const max =
    Number.isFinite(opts.max) && opts.max > 0 ? Math.floor(opts.max) : DEFAULT_MAX_SELECT;
  if (!list.length) return [];

  const balance = list.find((s) => s && s.name === ALWAYS_ON_SKILL) || null;
  const cmd = String(text || '').toLowerCase().trim();

  // No command -> just the always-on modifier (catalog still lists everything).
  if (!cmd) return balance ? [balance] : [];

  const cmdSet = toTokenSet(cmd);
  const scored = [];
  for (const s of list) {
    if (!s || s === balance) continue; // balance added unconditionally below
    const idx = getIndex(s);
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
 * Resolve the ATOMIC subskills referenced (via the `subskills` field) by a set of
 * already-selected skills. Returns the referenced skill objects NOT already in
 * `selected`, de-duplicated and in declaration order. ONE level deep. Never throws.
 *
 * @param {Array<object>} skills    the full in-memory library (for lookup)
 * @param {Array<object>} selected  skill objects (e.g. from selectSkills)
 * @param {{exclude?:Set<string>}} [opts]
 * @returns {Array<object>} de-duplicated subskill objects (a subset of `skills`)
 */
export function expandSubskills(skills, selected, opts = {}) {
  const all = Array.isArray(skills) ? skills : [];
  const list = Array.isArray(selected) ? selected : [];
  if (!list.length || !all.length) return [];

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
// compose — but that list must stay CHEAP as the library grows. So the catalog is
// hard-capped at CATALOG_BUDGET characters and DEGRADES GRACEFULLY:
//   T1  "name [category]: short description"   (small library — richest)
//   T2  "name [category]"                       (medium — drop descriptions)
//   T3  grouped by category, ALL names + counts (large — drop per-skill lines)
//   T4  grouped by category, names per category CAPPED with "…+N more"  (900+)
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
 * @param {Array<object>} all     skill objects (e.g. getSkillCatalog())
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

  // T4: grouped + per-category cap so EVERY category survives the budget.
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
