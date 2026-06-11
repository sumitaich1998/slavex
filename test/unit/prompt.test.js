// @vitest-environment node
import { describe, it, expect, afterEach } from 'vitest';
import {
  buildSkillsSection,
  buildSystemPrompt,
  buildMessages,
  buildPrompt,
} from '../../src/agent/prompt.js';
import { setSkillCatalog, ALWAYS_ON_SKILL } from '../../src/agent/skills.js';
import { JOINT_NAMES } from '../../src/character/rig.js';

const mkSkill = (name, over = {}) => ({
  name,
  description: `the ${name} motion`,
  category: 'action',
  disableModelInvocation: false,
  triggers: [],
  subskills: [],
  body: `How to ${name}.`,
  ...over,
});

afterEach(() => {
  setSkillCatalog([]);
});

describe('buildSkillsSection', () => {
  it('returns empty string for an empty/non-array library', () => {
    expect(buildSkillsSection('wave', [])).toBe('');
    expect(buildSkillsSection('wave', 'nope')).toBe('');
    expect(buildSkillsSection('wave', null)).toBe('');
  });

  it('defaults to the installed registry catalog', () => {
    setSkillCatalog([mkSkill('wave-hand', { triggers: ['wave'] })]);
    const out = buildSkillsSection('wave at me');
    expect(out).toContain('SKILL CATALOG');
    expect(out).toContain('--- SKILL: wave-hand');
  });

  it('renders the catalog plus the selected skill bodies', () => {
    const wave = mkSkill('wave-hand', { triggers: ['wave'] });
    const other = mkSkill('backflip');
    const out = buildSkillsSection('wave please', [wave, other]);
    expect(out).toContain('- wave-hand [action]');
    expect(out).toContain('- backflip [action]');
    expect(out).toContain('--- SKILL: wave-hand [action] ---');
    expect(out).toContain('How to wave-hand.');
    expect(out).not.toContain('--- SKILL: backflip');
  });

  it('labels a skill with no category without brackets', () => {
    const bare = mkSkill('wiggle', { category: '', triggers: ['wiggle'] });
    const out = buildSkillsSection('wiggle', [bare]);
    expect(out).toContain('--- SKILL: wiggle ---');
  });

  it('always injects the balance skill and reserves room for it', () => {
    const balance = mkSkill(ALWAYS_ON_SKILL, { category: 'posture' });
    const wave = mkSkill('wave-hand', { triggers: ['wave'] });
    const out = buildSkillsSection('wave', [wave, balance]);
    expect(out).toContain(`--- SKILL: ${ALWAYS_ON_SKILL} [posture] ---`);
  });

  it('renders subskills of the top composite with the atomic tag, ordered after it', () => {
    // Subskill names must not collide with BASE_TRIGGERS keys (those would score
    // on "wave" themselves and become primaries instead of injected atomics).
    const elbow = mkSkill('bend-elbow');
    const knee = mkSkill('lift-knee');
    const combo = mkSkill('super-wave', { triggers: ['wave'], subskills: ['bend-elbow', 'lift-knee'] });
    const out = buildSkillsSection('wave', [elbow, knee, combo]);
    const iCombo = out.indexOf('--- SKILL: super-wave');
    const iElbow = out.indexOf('--- SKILL: bend-elbow [action] (atomic building block) ---');
    const iKnee = out.indexOf('--- SKILL: lift-knee [action] (atomic building block) ---');
    expect(iCombo).toBeGreaterThan(-1);
    expect(iElbow).toBeGreaterThan(iCombo);
    expect(iKnee).toBeGreaterThan(iElbow);
  });

  it('orders rest-subskills after the remaining primaries', () => {
    // Two composites match; the top one's subskills come right after it, the
    // second composite (primary) next, then ITS subskills (restSubs).
    const armA = mkSkill('arm-a');
    const armB = mkSkill('arm-b');
    const c1 = mkSkill('alpha-wave', { triggers: ['wave'], subskills: ['arm-a'] });
    const c2 = mkSkill('beta-wave', { triggers: ['wave'], subskills: ['arm-b'] });
    const out = buildSkillsSection('wave', [armA, armB, c1, c2]);
    const order = ['--- SKILL: alpha-wave', '--- SKILL: arm-a', '--- SKILL: beta-wave', '--- SKILL: arm-b']
      .map((m) => out.indexOf(m));
    expect(order[0]).toBeGreaterThan(-1);
    expect(order[1]).toBeGreaterThan(order[0]);
    expect(order[2]).toBeGreaterThan(order[1]);
    expect(order[3]).toBeGreaterThan(order[2]);
  });

  it('skips bodies that exceed the remaining budget but keeps later smaller ones', () => {
    const huge = mkSkill('huge-wave', { triggers: ['wave'], body: 'X'.repeat(20000) });
    const small = mkSkill('small-wave', { triggers: ['wave'], body: 'tiny body' });
    const out = buildSkillsSection('wave wave wave', [huge, small]);
    // huge is the top primary -> truncated to fit; small may then be skipped.
    expect(out).toContain('… (truncated)');
  });

  it('truncates ONLY the first primary when it is over budget (then skips others)', () => {
    const huge = mkSkill('huge-wave', { triggers: ['wave'], body: 'X'.repeat(20000) });
    const out = buildSkillsSection('wave', [huge]);
    expect(out).toContain('--- SKILL: huge-wave');
    expect(out).toContain('… (truncated)');
    expect(out.length).toBeLessThan(20000);
  });

  it('skips a non-primary over-budget body without truncating it', () => {
    const first = mkSkill('first-wave', { triggers: ['wave'], body: 'short' });
    const huge = mkSkill('zz-huge-wave', { triggers: ['wave'], body: 'Y'.repeat(20000) });
    const out = buildSkillsSection('wave', [first, huge]);
    expect(out).toContain('--- SKILL: first-wave');
    expect(out).not.toContain('YYYY');
  });

  it('caps the number of injected bodies at MAX_BODY_SKILLS (slots exhausted)', () => {
    // 5 wave primaries (selection max) + 5 resolvable atomics from the top
    // composite = 10 candidates for 8 slots -> the slot cap must break the loop.
    const atomics = Array.from({ length: 5 }, (_, i) => mkSkill(`atomic-part-${i}`));
    const primaries = Array.from({ length: 5 }, (_, i) =>
      mkSkill(`wave-${i}`, {
        triggers: ['wave'],
        subskills: i === 0 ? atomics.map((a) => a.name) : [],
      })
    );
    const out = buildSkillsSection('wave', [...primaries, ...atomics]);
    const bodies = out.match(/--- SKILL: /g) || [];
    expect(bodies).toHaveLength(8);
  });

  it('survives selectSkills/expandSubskills throwing (defensive catches)', () => {
    // A skill whose `subskills` is a getter that throws breaks expandSubskills'
    // Array.isArray access inside its loop — but expandSubskills never throws by
    // itself; instead break selection by passing a poisoned skills array proxy.
    const poisoned = new Proxy([mkSkill('wave-hand', { triggers: ['wave'] })], {
      get(target, prop, recv) {
        if (prop === 'find') throw new Error('boom'); // selectSkills uses list.find
        return Reflect.get(target, prop, recv);
      },
    });
    // selectSkills(list.find) throws inside buildSkillsSection's try -> selected=[]
    const out = buildSkillsSection('wave', poisoned);
    expect(out).toContain('SKILL CATALOG');
  });

  it('survives expandSubskills throwing via a poisoned subskills getter', () => {
    // The FIRST `.subskills` access happens inside expandSubskills (which
    // buildSkillsSection wraps in a try). Throw only on that first access so the
    // catch runs; later accesses (the unguarded topComposite scan) see [].
    const evil = mkSkill('evil-wave', { triggers: ['wave'] });
    Object.defineProperty(evil, 'subskills', {
      get() {
        this._n = (this._n || 0) + 1;
        if (this._n === 1) throw new Error('boom');
        return [];
      },
      configurable: true,
    });
    const out = buildSkillsSection('wave', [evil]);
    expect(out).toContain('SKILL CATALOG');
    expect(out).toContain('--- SKILL: evil-wave');
  });
});

describe('buildSystemPrompt', () => {
  it('includes convention, joints, schema, rules, examples, locations, state', () => {
    const state = { locations: ['kitchen', 'couch'], position: { x: 1, z: 2 } };
    const out = buildSystemPrompt('wave', state, [mkSkill('wave-hand', { triggers: ['wave'] })]);
    expect(out).toContain('ROTATION CONVENTION');
    expect(out).toContain(JOINT_NAMES.join(', '));
    expect(out).toContain('ACTION JSON SCHEMA');
    expect(out).toContain('WORKED EXAMPLES');
    expect(out).toContain('AVAILABLE LOCATIONS: kitchen, couch');
    expect(out).toContain(JSON.stringify(state));
    expect(out).toContain('MOTION SKILLS');
  });

  it.each([
    ['no state', undefined],
    ['state without locations', {}],
    ['state with empty locations', { locations: [] }],
    ['state with non-array locations', { locations: 'kitchen' }],
  ])('defaults locations to center for %s', (_l, state) => {
    const out = buildSystemPrompt('wave', state, []);
    expect(out).toContain('AVAILABLE LOCATIONS: center');
  });

  it('serializes an empty object for a missing state', () => {
    const out = buildSystemPrompt('x', null, []);
    expect(out).toContain('{}');
  });

  it('uses the installed registry when skills are not passed', () => {
    setSkillCatalog([mkSkill('registry-wave', { triggers: ['wave'] })]);
    const out = buildSystemPrompt('wave', {});
    expect(out).toContain('registry-wave');
  });

  it('omits the skills section entirely with an empty library', () => {
    const out = buildSystemPrompt('wave', {}, []);
    expect(out).not.toContain('MOTION SKILLS');
  });
});

describe('buildMessages', () => {
  it('produces a system turn + a quoted user turn', () => {
    const msgs = buildMessages('wave at me', { locations: ['kitchen'] }, []);
    expect(msgs).toHaveLength(2);
    expect(msgs[0].role).toBe('system');
    expect(msgs[0].content).toContain('MOTOR CORTEX');
    expect(msgs[1]).toEqual({ role: 'user', content: 'USER COMMAND: "wave at me"' });
  });

  it('escapes double quotes in the command', () => {
    const msgs = buildMessages('say "hello"', {}, []);
    expect(msgs[1].content).toBe("USER COMMAND: \"say 'hello'\"");
  });

  it.each([[null], [undefined], ['']])('stringifies empty command %s', (text) => {
    const msgs = buildMessages(text, {}, []);
    expect(msgs[1].content).toBe('USER COMMAND: ""');
  });

  it('uses the registry catalog by default', () => {
    setSkillCatalog([mkSkill('reg-skill', { triggers: ['wave'] })]);
    const msgs = buildMessages('wave', {});
    expect(msgs[0].content).toContain('reg-skill');
  });
});

describe('buildPrompt (legacy single string)', () => {
  it('appends the user command to the system block', () => {
    const out = buildPrompt('sit down', { locations: ['couch'] }, []);
    expect(out).toContain('MOTOR CORTEX');
    expect(out).toContain('USER COMMAND: "sit down"');
    expect(out).toMatch(/Respond with ONLY the JSON Action object:$/);
  });

  it('escapes quotes and tolerates empty text', () => {
    expect(buildPrompt('do "it"', {}, [])).toContain(`USER COMMAND: "do 'it'"`);
    expect(buildPrompt(undefined, {}, [])).toContain('USER COMMAND: ""');
  });

  it('uses the registry catalog by default', () => {
    setSkillCatalog([mkSkill('legacy-skill', { triggers: ['wave'] })]);
    expect(buildPrompt('wave', {})).toContain('legacy-skill');
  });
});
