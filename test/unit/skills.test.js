// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  SKILL_CATEGORIES,
  ALWAYS_ON_SKILL,
  setSkillCatalog,
  getSkillCatalog,
  parseFrontmatter,
  parseSkill,
  selectSkills,
  expandSubskills,
  buildCatalog,
  CATALOG_BUDGET,
} from '../../src/agent/skills.js';

const mkSkill = (name, over = {}) => ({
  name,
  description: '',
  category: '',
  disableModelInvocation: false,
  triggers: [],
  subskills: [],
  body: `body of ${name}`,
  ...over,
});

afterEach(() => {
  setSkillCatalog([]);
});

describe('skills.js — constants', () => {
  it('SKILL_CATEGORIES lists the canonical categories', () => {
    expect(SKILL_CATEGORIES).toContain('locomotion');
    expect(SKILL_CATEGORIES).toContain('posture');
    expect(SKILL_CATEGORIES).toHaveLength(13);
  });

  it('ALWAYS_ON_SKILL is balance-and-posture', () => {
    expect(ALWAYS_ON_SKILL).toBe('balance-and-posture');
  });

  it('CATALOG_BUDGET is a positive number', () => {
    expect(CATALOG_BUDGET).toBe(6000);
  });
});

describe('setSkillCatalog / getSkillCatalog', () => {
  it('installs an array (filtering falsy entries) and returns it', () => {
    const a = mkSkill('a');
    const out = setSkillCatalog([a, null, undefined, false]);
    expect(out).toEqual([a]);
    expect(getSkillCatalog()).toEqual([a]);
  });

  it.each([[null], [undefined], ['x'], [42], [{}]])('coerces non-array %s to []', (v) => {
    setSkillCatalog([mkSkill('seed')]);
    expect(setSkillCatalog(v)).toEqual([]);
    expect(getSkillCatalog()).toEqual([]);
  });
});

describe('parseFrontmatter', () => {
  it('returns {} for empty/falsy blocks', () => {
    expect(parseFrontmatter('')).toEqual({});
    expect(parseFrontmatter(null)).toEqual({});
    expect(parseFrontmatter(undefined)).toEqual({});
  });

  it('parses simple key: value pairs and skips non-matching lines', () => {
    const out = parseFrontmatter('name: dance\n# comment\n  indented: not-a-key\ncategory: dance');
    expect(out).toEqual({ name: 'dance', category: 'dance' });
  });

  it.each([
    ['double quotes', 'name: "quoted name"', 'quoted name'],
    ['single quotes', "name: 'quoted name'", 'quoted name'],
  ])('strips %s', (_l, block, expected) => {
    expect(parseFrontmatter(block).name).toBe(expected);
  });

  it('keeps a single quote character (length 1 guard)', () => {
    expect(parseFrontmatter('name: "').name).toBe('"');
    expect(parseFrontmatter("name: '").name).toBe("'");
  });

  it('keeps mismatched quotes as-is', () => {
    expect(parseFrontmatter('name: "half').name).toBe('"half');
  });

  it.each([
    ['folded >', 'description: >\n  line one\n  line two', 'line one line two'],
    ['literal |', 'description: |\n  line one\n  line two', 'line one\nline two'],
    ['folded >-', 'description: >-\n  a\n  b', 'a b'],
    ['literal |-', 'description: |-\n  a\n  b', 'a\nb'],
  ])('parses a %s block scalar', (_l, block, expected) => {
    expect(parseFrontmatter(block).description).toBe(expected);
  });

  it('stops a block scalar at the first non-indented line', () => {
    const out = parseFrontmatter('description: >\n  collected\nname: next');
    expect(out.description).toBe('collected');
    expect(out.name).toBe('next');
  });

  it('handles a block scalar at end-of-input with no following lines', () => {
    expect(parseFrontmatter('description: >').description).toBe('');
  });

  it('collects a YAML list under an empty value', () => {
    const out = parseFrontmatter('triggers:\n  - walk\n  - go to\nname: x');
    expect(out.triggers).toBe('walk, go to');
    expect(out.name).toBe('x');
  });

  it('keeps an empty value when no list items follow', () => {
    expect(parseFrontmatter('triggers:\nname: x')).toEqual({ triggers: '', name: 'x' });
  });

  it('trims unquoted values', () => {
    expect(parseFrontmatter('name:    spaced   ').name).toBe('spaced');
  });
});

describe('parseSkill', () => {
  it.each([[null], [undefined], [''], ['   '], [42]])('returns null for unusable raw %s', (raw) => {
    expect(parseSkill(raw, 'dir')).toBeNull();
  });

  it('parses a full SKILL.md with frontmatter', () => {
    const raw = [
      '---',
      'name: push-up',
      'description: Mimes push-ups.',
      'category: Exercise',
      'disable-model-invocation: true',
      'triggers: push-up, press-ups; pushups | push ups',
      'subskills: [move-arm, "move-torso"]',
      '---',
      '# Push-up',
      'Body text here.',
    ].join('\n');
    const s = parseSkill(raw, 'push-up-dir');
    expect(s).toEqual({
      name: 'push-up',
      description: 'Mimes push-ups.',
      category: 'exercise',
      disableModelInvocation: true,
      triggers: ['push-up', 'press-ups', 'pushups', 'push ups'],
      subskills: ['move-arm', 'move-torso'],
      body: '# Push-up\nBody text here.',
    });
  });

  it('normalizes \\r\\n line endings', () => {
    const s = parseSkill('---\r\nname: x\r\n---\r\nbody', 'd');
    expect(s.name).toBe('x');
    expect(s.body).toBe('body');
  });

  it('uses the dir name when frontmatter has no name', () => {
    const s = parseSkill('---\ncategory: dance\n---\nbody', 'my-dir');
    expect(s.name).toBe('my-dir');
  });

  it('works with no frontmatter at all (whole text is the body)', () => {
    const s = parseSkill('just a body', 'dir-name');
    expect(s.name).toBe('dir-name');
    expect(s.body).toBe('just a body');
    expect(s.triggers).toEqual([]);
    expect(s.subskills).toEqual([]);
  });

  it('returns null when neither frontmatter nor dirName provide a name', () => {
    expect(parseSkill('body only', '')).toBeNull();
    expect(parseSkill('body only', undefined)).toBeNull();
    expect(parseSkill('---\ncategory: x\n---\nbody', '   ')).toBeNull();
  });

  it.each([
    ['true', true],
    ['TRUE', true],
    ['True', true],
    ['false', false],
    ['yes', false],
    ['', false],
  ])('disable-model-invocation: %s -> %s', (v, expected) => {
    const s = parseSkill(`---\nname: x\ndisable-model-invocation: ${v}\n---\nb`, 'd');
    expect(s.disableModelInvocation).toBe(expected);
  });

  it('parses subskills from a YAML list', () => {
    const raw = '---\nname: x\nsubskills:\n  - move-arm\n  - move-leg\n---\nb';
    expect(parseSkill(raw, 'd').subskills).toEqual(['move-arm', 'move-leg']);
  });

  it('returns empty triggers/subskills when fields are missing', () => {
    const s = parseSkill('---\nname: x\n---\nbody', 'd');
    expect(s.triggers).toEqual([]);
    expect(s.subskills).toEqual([]);
  });

  it('lower-cases the category and trims fields', () => {
    const s = parseSkill('---\nname:  x \ncategory:  DANCE \ndescription:  d  \n---\nb', 'd');
    expect(s.category).toBe('dance');
    expect(s.description).toBe('d');
    expect(s.name).toBe('x');
  });
});

describe('selectSkills', () => {
  const balance = mkSkill(ALWAYS_ON_SKILL, { category: 'posture' });

  it('returns [] for a non-array or empty library', () => {
    expect(selectSkills(null, 'walk')).toEqual([]);
    expect(selectSkills(undefined, 'walk')).toEqual([]);
    expect(selectSkills([], 'walk')).toEqual([]);
    expect(selectSkills('nope', 'walk')).toEqual([]);
  });

  it('returns only the balance skill for an empty command', () => {
    expect(selectSkills([balance, mkSkill('walk')], '')).toEqual([balance]);
    expect(selectSkills([balance, mkSkill('walk')], null)).toEqual([balance]);
  });

  it('returns [] for an empty command when there is no balance skill', () => {
    expect(selectSkills([mkSkill('walk')], '')).toEqual([]);
  });

  it('selects by exact full-name hit and appends balance', () => {
    const walk = mkSkill('walk');
    const out = selectSkills([walk, balance, mkSkill('unrelated-thing')], 'walk forward');
    expect(out[0]).toBe(walk);
    expect(out).toContain(balance);
    expect(out).not.toContain(undefined);
  });

  it('matches a hyphenated name via its spaced phrase', () => {
    const tp = mkSkill('t-pose');
    // "t pose" doesn't word-hit "t-pose" but includes the spaced phrase.
    const out = selectSkills([tp], 'do a t pose now');
    expect(out[0]).toBe(tp);
  });

  it('scores category matches', () => {
    const dance = mkSkill('funky-groove', { category: 'dance' });
    const out = selectSkills([dance], 'dance for me');
    expect(out).toContain(dance);
  });

  it('scores explicit multi-word trigger phrases', () => {
    const s = mkSkill('approach-spot', { triggers: ['go to'] });
    const out = selectSkills([s], 'go to the corner');
    expect(out).toContain(s);
  });

  it('scores whole-word single triggers', () => {
    const s = mkSkill('hop-skill', { triggers: ['hop'] });
    expect(selectSkills([s], 'hop twice')).toContain(s);
  });

  it('scores compound command tokens containing a trigger (moonwalk ⊃ walk)', () => {
    const walk = mkSkill('walk');
    // BASE_TRIGGERS['walk'] includes 'walk'; "moonwalk" contains it.
    const out = selectSkills([walk], 'do the moonwalk');
    expect(out).toContain(walk);
  });

  it('caps description-overlap scoring (long descriptions cannot dominate)', () => {
    const wordy = mkSkill('wordy', {
      description: 'jump leap bound vault spring hurdle pounce lunge skip bounce',
    });
    const exact = mkSkill('jump');
    const out = selectSkills([wordy, exact], 'jump leap bound vault spring hurdle');
    expect(out[0]).toBe(exact); // name hit (4+3) beats capped desc overlap (4)
    expect(out).toContain(wordy);
  });

  it('adds the name-compound bonus for partial name/token containment', () => {
    const s = mkSkill('handstand');
    // "handstands" stems to "handstand"? stem drops trailing s -> exact token; use
    // a containment case instead: command token "handstanding" contains it after stem.
    const out = selectSkills([s], 'try handstanding now');
    expect(out).toContain(s);
  });

  it('excludes skills below MIN_SCORE', () => {
    const unrelated = mkSkill('quantum-flux', { description: 'totally unrelated' });
    expect(selectSkills([unrelated], 'wave your arm')).toEqual([]);
  });

  it('breaks score ties by name for deterministic prompts', () => {
    const b = mkSkill('b-kick', { triggers: ['kick'] });
    const a = mkSkill('a-kick', { triggers: ['kick'] });
    const out = selectSkills([b, a], 'kick');
    expect(out.map((s) => s.name)).toEqual(['a-kick', 'b-kick']);
  });

  it('bounds results by opts.max (and floors fractional max)', () => {
    const lib = ['s1', 's2', 's3', 's4'].map((n) => mkSkill(`${n}-kick`, { triggers: ['kick'] }));
    expect(selectSkills(lib, 'kick', { max: 2 })).toHaveLength(2);
    expect(selectSkills(lib, 'kick', { max: 2.9 })).toHaveLength(2);
  });

  it.each([[0], [-1], [NaN], [undefined]])('falls back to the default max for %s', (max) => {
    const lib = Array.from({ length: 7 }, (_, i) => mkSkill(`k${i}-kick`, { triggers: ['kick'] }));
    expect(selectSkills(lib, 'kick', { max })).toHaveLength(5); // DEFAULT_MAX_SELECT
  });

  it('skips falsy entries in the library', () => {
    const kick = mkSkill('kick');
    expect(selectSkills([null, kick, undefined], 'kick')).toContain(kick);
  });

  it('does not duplicate balance when it scores on its own', () => {
    const out = selectSkills([balance], 'fix your balance and posture');
    expect(out.filter((s) => s === balance)).toHaveLength(1);
  });

  it('reuses the cached per-skill index across calls', () => {
    const kick = mkSkill('kick');
    const lib = [kick];
    const first = selectSkills(lib, 'kick');
    const second = selectSkills(lib, 'kick'); // INDEX_CACHE hit
    expect(first).toEqual(second);
  });

  it('falls back to substring matching when RegExp construction fails', () => {
    const kick = mkSkill('kick');
    const RealRegExp = globalThis.RegExp;
    // eslint-disable-next-line no-global-assign
    globalThis.RegExp = function ThrowingRegExp() {
      throw new Error('regex engine unavailable');
    };
    try {
      const out = selectSkills([kick], 'kick now');
      expect(out).toContain(kick); // wordHit catch -> includes() fallback
    } finally {
      globalThis.RegExp = RealRegExp;
    }
  });

  it('skips empty trigger strings', () => {
    const s = mkSkill('shimmy', { triggers: ['', 'shimmy'] });
    expect(selectSkills([s], 'shimmy')).toContain(s);
  });

  it('stems plurals so "arms" matches an "arm" token (singular/plural)', () => {
    const s = mkSkill('arm-wave', { description: 'wave the arm' });
    expect(selectSkills([s], 'wave both arms')).toContain(s);
  });

  it('keeps a stemmed token ending in double-s intact (hisss -> hiss)', () => {
    // "hisss": the doubled-consonant rule trims to "hiss", and the plural rule
    // must NOT strip the final s of a -ss word.
    const s = mkSkill('snake-hiss', { triggers: ['hiss'] });
    expect(selectSkills([s], 'go hisss at them')).toContain(s);
  });

  it('drops tokens that stem into stopwords ("sides" -> "side")', () => {
    // "sides" passes the raw-stopword gate but stems to the stopword "side";
    // nothing else in the command scores, so no skill is selected.
    const s = mkSkill('quantum-flux', { description: 'unrelated' });
    expect(selectSkills([s], 'sides')).toEqual([]);
  });

  it('tolerates skill objects with no triggers field at all', () => {
    const bare = { name: 'kick', subskills: [], body: 'b' }; // no triggers key
    expect(selectSkills([bare], 'kick')).toContain(bare);
  });
});

describe('expandSubskills', () => {
  const arm = mkSkill('move-arm');
  const leg = mkSkill('move-leg');
  const torso = mkSkill('move-torso');
  const combo = mkSkill('combo', { subskills: ['move-arm', 'move-leg'] });

  it.each([
    ['non-array skills', 'x', [combo]],
    ['non-array selected', [arm], 'x'],
    ['empty skills', [], [combo]],
    ['empty selected', [arm], []],
  ])('returns [] for %s', (_l, skills, selected) => {
    expect(expandSubskills(skills, selected)).toEqual([]);
  });

  it('resolves referenced subskills in declaration order', () => {
    expect(expandSubskills([arm, leg, combo], [combo])).toEqual([arm, leg]);
  });

  it('never re-includes already-selected skills', () => {
    expect(expandSubskills([arm, leg, combo], [combo, arm])).toEqual([leg]);
  });

  it('honors the exclude set', () => {
    expect(expandSubskills([arm, leg, combo], [combo], { exclude: new Set(['move-leg']) })).toEqual([arm]);
  });

  it('ignores a non-Set exclude', () => {
    expect(expandSubskills([arm, leg, combo], [combo], { exclude: ['move-leg'] })).toEqual([arm, leg]);
  });

  it('de-duplicates across multiple composites', () => {
    const combo2 = mkSkill('combo2', { subskills: ['move-arm', 'move-torso'] });
    expect(expandSubskills([arm, leg, torso, combo, combo2], [combo, combo2])).toEqual([arm, leg, torso]);
  });

  it('skips missing referenced skills', () => {
    const broken = mkSkill('broken', { subskills: ['does-not-exist', 'move-arm'] });
    expect(expandSubskills([arm, broken], [broken])).toEqual([arm]);
  });

  it('skips empty subskill names and non-array subskills', () => {
    const weird = mkSkill('weird', { subskills: ['', 'move-arm'] });
    const nonArr = mkSkill('nonarr', { subskills: 'move-arm' });
    expect(expandSubskills([arm, weird, nonArr], [weird, nonArr])).toEqual([arm]);
  });

  it('tolerates falsy entries in selected', () => {
    expect(expandSubskills([arm, combo], [null, combo])).toEqual([arm]);
  });
});

describe('buildCatalog', () => {
  it('returns empty string for empty/non-array input', () => {
    expect(buildCatalog([])).toBe('');
    expect(buildCatalog(null)).toBe('');
    expect(buildCatalog([null, undefined])).toBe('');
  });

  it('T1: renders one rich line per skill when the budget allows', () => {
    const out = buildCatalog([
      mkSkill('walk', { category: 'locomotion', description: 'Walks forward. More detail.' }),
      mkSkill('nameless-cat', { description: '' }),
    ]);
    expect(out).toContain('- walk [locomotion]: Walks forward.');
    expect(out).toContain('- nameless-cat: (no description)');
  });

  it('truncates an over-long first sentence with an ellipsis', () => {
    const longDesc = `${'word '.repeat(60)}end.`;
    const out = buildCatalog([mkSkill('talky', { description: longDesc })]);
    expect(out).toMatch(/…$/m);
  });

  it('collapses whitespace in descriptions', () => {
    const out = buildCatalog([mkSkill('x', { description: 'a   b\n\nc.' })]);
    expect(out).toContain('a b c.');
  });

  it('T2: drops descriptions when T1 exceeds the budget', () => {
    const skills = [
      mkSkill('alpha', { category: 'dance', description: 'long description here for budget' }),
      mkSkill('beta', { category: 'sport', description: 'another long description here' }),
    ];
    const t1 = buildCatalog(skills);
    const out = buildCatalog(skills, t1.length - 1);
    expect(out).toBe('- alpha [dance]\n- beta [sport]');
  });

  it('T3: groups all names by category when T2 exceeds the budget', () => {
    // Many skills in ONE category: grouping is much shorter than per-skill lines.
    const skills = [
      ...['b1', 'a1', 'c1', 'd1', 'e1', 'f1'].map((n) => mkSkill(`${n}-move`, { category: 'dance' })),
      mkSkill('kickflip', {}), // no category -> 'other'
    ];
    const compactLen = skills
      .map((s) => `- ${s.name}${s.category ? ` [${s.category}]` : ''}`)
      .join('\n').length;
    const groupedAll =
      '- dance (6): a1-move, b1-move, c1-move, d1-move, e1-move, f1-move\n- other (1): kickflip';
    expect(groupedAll.length).toBeLessThan(compactLen); // sanity for the tier gap
    const out = buildCatalog(skills, compactLen - 1);
    expect(out).toBe(groupedAll); // names sorted within category, categories sorted
  });

  it('T4: caps names per category with an "…+N more" tail', () => {
    const many = Array.from({ length: 40 }, (_, i) =>
      mkSkill(`dance-step-number-${String(i).padStart(2, '0')}`, { category: 'dance' })
    );
    const out = buildCatalog(many, 120);
    expect(out).toContain('…+');
    expect(out).toContain('- dance (40):');
  });

  it('T4: hard-truncates when even capped lines exceed the budget (multi-category)', () => {
    const skills = [
      mkSkill('aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa-one', { category: 'alpha-category' }),
      mkSkill('bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb-two', { category: 'beta-category' }),
      mkSkill('cccccccccccccccccccccccccccccccccccccccc-three', { category: 'gamma-category' }),
    ];
    const out = buildCatalog(skills, 60);
    expect(out).toContain('(catalog truncated to stay within budget)');
    expect(out.length).toBeLessThan(200);
  });

  it('T4: hard-truncates a single over-budget category line (no newline in cut)', () => {
    const skills = [
      mkSkill('one-very-long-skill-name-that-overflows-everything-completely', { category: 'solo-category-name' }),
      mkSkill('two-very-long-skill-name-that-overflows-everything-completely', { category: 'solo-category-name' }),
    ];
    const out = buildCatalog(skills, 30);
    expect(out).toContain('(catalog truncated to stay within budget)');
  });

  it.each([[0], [-5], [NaN], [Infinity]])('treats invalid budget %s as the default', (b) => {
    const out = buildCatalog([mkSkill('walk', { description: 'Walks.' })], b);
    expect(out).toBe('- walk: Walks.');
  });

  it('keeps the empty-name-tail branch when names fit exactly (no "+N more")', () => {
    const skills = [mkSkill('aa', { category: 'c' }), mkSkill('bb', { category: 'c' })];
    // groupedAll for one category is short; force T4 with a budget below grouped
    // but large enough per-share to show all names.
    const groupedAll = `- c (2): aa, bb`;
    const out = buildCatalog(skills, groupedAll.length - 1);
    expect(out).toContain('- c (2):');
  });
});
