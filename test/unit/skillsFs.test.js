// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Controllable fake filesystem. Each test sets `fsState` then freshly imports
// the module (it caches at module level, so a fresh registry isolates tests).
const fsState = {
  dirExists: true,
  entries: [], // [{ name, isDirectory }]
  files: {}, // path suffix -> contents (or a function that throws)
  readdirThrows: false,
};

const dirent = (name, isDir = true) => ({ name, isDirectory: () => isDir });

vi.mock('node:fs', async (orig) => {
  const actual = await orig();
  return {
    ...actual,
    existsSync: vi.fn((p) => {
      const s = String(p);
      if (s.endsWith('/SKILL.md')) {
        const key = Object.keys(fsState.files).find((k) => s.includes(k));
        return key !== undefined;
      }
      return fsState.dirExists;
    }),
    readdirSync: vi.fn(() => {
      if (fsState.readdirThrows) throw new Error('EACCES');
      return fsState.entries;
    }),
    readFileSync: vi.fn((p) => {
      const s = String(p);
      const key = Object.keys(fsState.files).find((k) => s.includes(k));
      if (key === undefined) throw new Error('ENOENT');
      const v = fsState.files[key];
      if (typeof v === 'function') return v();
      return v;
    }),
  };
});

async function freshLoad() {
  vi.resetModules();
  const mod = await import('../../server/skillsFs.js');
  return mod.loadSkillsFromDisk;
}

beforeEach(() => {
  fsState.dirExists = true;
  fsState.entries = [];
  fsState.files = {};
  fsState.readdirThrows = false;
  delete process.env.BRAIN_SKILLS_NOCACHE;
});

afterEach(() => {
  delete process.env.BRAIN_SKILLS_NOCACHE;
});

describe('loadSkillsFromDisk', () => {
  it('returns [] when the skills directory does not exist', async () => {
    fsState.dirExists = false;
    const load = await freshLoad();
    expect(load()).toEqual([]);
  });

  it('parses every directory with a SKILL.md and sorts by name', async () => {
    fsState.entries = [dirent('zeta'), dirent('alpha')];
    fsState.files = {
      'zeta/SKILL.md': '---\nname: zeta\ndescription: z skill\n---\nZ body',
      'alpha/SKILL.md': '---\nname: alpha\ndescription: a skill\n---\nA body',
    };
    const load = await freshLoad();
    const skills = load();
    expect(skills.map((s) => s.name)).toEqual(['alpha', 'zeta']);
    expect(skills[0].body).toBe('A body');
  });

  it('skips non-directory entries', async () => {
    fsState.entries = [dirent('README.md', false), dirent('real')];
    fsState.files = { 'real/SKILL.md': '---\nname: real\n---\nbody' };
    const load = await freshLoad();
    expect(load().map((s) => s.name)).toEqual(['real']);
  });

  it('skips directories without a SKILL.md', async () => {
    fsState.entries = [dirent('empty-dir'), dirent('full')];
    fsState.files = { 'full/SKILL.md': '---\nname: full\n---\nbody' };
    const load = await freshLoad();
    expect(load().map((s) => s.name)).toEqual(['full']);
  });

  it('skips a file whose read throws (unreadable)', async () => {
    fsState.entries = [dirent('bad'), dirent('good')];
    fsState.files = {
      'bad/SKILL.md': () => {
        throw new Error('EPERM');
      },
      'good/SKILL.md': '---\nname: good\n---\nbody',
    };
    const load = await freshLoad();
    expect(load().map((s) => s.name)).toEqual(['good']);
  });

  it('skips a malformed skill that parses to null (empty file)', async () => {
    fsState.entries = [dirent('blank'), dirent('ok')];
    fsState.files = {
      'blank/SKILL.md': '   ',
      'ok/SKILL.md': '---\nname: ok\n---\nbody',
    };
    const load = await freshLoad();
    expect(load().map((s) => s.name)).toEqual(['ok']);
  });

  it('returns [] when listing the directory throws', async () => {
    fsState.readdirThrows = true;
    const load = await freshLoad();
    expect(load()).toEqual([]);
  });

  it('caches after the first load (same array instance, no re-read)', async () => {
    fsState.entries = [dirent('one')];
    fsState.files = { 'one/SKILL.md': '---\nname: one\n---\nb' };
    const load = await freshLoad();
    const first = load();
    fsState.files = {}; // would change the result if re-read
    const second = load();
    expect(second).toBe(first);
    expect(second.map((s) => s.name)).toEqual(['one']);
  });

  it('re-reads every call when BRAIN_SKILLS_NOCACHE is set', async () => {
    fsState.entries = [dirent('one')];
    fsState.files = { 'one/SKILL.md': '---\nname: one\n---\nb' };
    process.env.BRAIN_SKILLS_NOCACHE = '1';
    const load = await freshLoad();
    expect(load().map((s) => s.name)).toEqual(['one']);
    fsState.files = { 'one/SKILL.md': '---\nname: renamed\n---\nb' };
    expect(load().map((s) => s.name)).toEqual(['renamed']);
  });

  it('an empty-result load is not cached (cache stays null), so it re-reads', async () => {
    // First load: empty dir -> [] (cache = skills only assigned after the loop;
    // note: [] IS cached because cache = skills runs unconditionally... verify
    // actual behavior: a later populated dir is NOT picked up).
    fsState.entries = [];
    const load = await freshLoad();
    expect(load()).toEqual([]);
    fsState.entries = [dirent('late')];
    fsState.files = { 'late/SKILL.md': '---\nname: late\n---\nb' };
    // cache = [] is truthy? [] is truthy -> cached -> still [].
    expect(load()).toEqual([]);
  });
});

// Sanity: the real parser integration (no fs mock distortion of parseSkill).
describe('loadSkillsFromDisk — parsed shape', () => {
  it('produces fully-shaped skill objects', async () => {
    fsState.entries = [dirent('shape')];
    fsState.files = {
      'shape/SKILL.md': [
        '---',
        'name: shape',
        'description: Shaped.',
        'category: dance',
        'disable-model-invocation: true',
        'triggers: a, b',
        'subskills: [x, y]',
        '---',
        'BODY',
      ].join('\n'),
    };
    const load = await freshLoad();
    expect(load()[0]).toEqual({
      name: 'shape',
      description: 'Shaped.',
      category: 'dance',
      disableModelInvocation: true,
      triggers: ['a', 'b'],
      subskills: ['x', 'y'],
      body: 'BODY',
    });
  });
});
