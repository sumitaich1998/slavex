// @vitest-environment node
// =============================================================================
// server/skillsFs.js — branch coverage with a fully mocked node:fs.
// (Real-disk integration lives in test/integration/skillsFs.disk.node.test.js.)
// =============================================================================
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const fsMock = vi.hoisted(() => ({
  existsSync: vi.fn(),
  readdirSync: vi.fn(),
  readFileSync: vi.fn(),
}));
vi.mock('node:fs', () => ({ ...fsMock, default: fsMock }));

/** A SKILL.md body with standard frontmatter. */
function skillMd(name, extraFm = '') {
  return `---\nname: ${name}\ndescription: Test skill ${name}.\ncategory: gesture\n${extraFm}---\n\nBody of ${name}.\n`;
}

/** A fake fs.Dirent. */
function dirent(name, isDir = true) {
  return { name, isDirectory: () => isDir };
}

const isSkillsDir = (p) => /\.cursor[\\/]+skills[\\/]*$/.test(String(p));
const isSkillFile = (p) => String(p).endsWith('SKILL.md');

/** Fresh module instance so the module-level cache starts empty. */
async function freshLoad() {
  vi.resetModules();
  const mod = await import('../../server/skillsFs.js');
  return mod.loadSkillsFromDisk;
}

let envBackup;
beforeEach(() => {
  envBackup = process.env.BRAIN_SKILLS_NOCACHE;
  delete process.env.BRAIN_SKILLS_NOCACHE;
  fsMock.existsSync.mockReset();
  fsMock.readdirSync.mockReset();
  fsMock.readFileSync.mockReset();
});
afterEach(() => {
  if (envBackup === undefined) delete process.env.BRAIN_SKILLS_NOCACHE;
  else process.env.BRAIN_SKILLS_NOCACHE = envBackup;
});

describe('skillsFs.loadSkillsFromDisk — error containment', () => {
  it('returns [] when the skills directory does not exist', async () => {
    const load = await freshLoad();
    fsMock.existsSync.mockReturnValue(false);
    expect(load()).toEqual([]);
    expect(fsMock.readdirSync).not.toHaveBeenCalled();
  });

  it('returns [] when existsSync itself throws', async () => {
    const load = await freshLoad();
    fsMock.existsSync.mockImplementation(() => {
      throw new Error('EPERM');
    });
    expect(load()).toEqual([]);
  });

  it('returns [] when readdirSync throws', async () => {
    const load = await freshLoad();
    fsMock.existsSync.mockReturnValue(true);
    fsMock.readdirSync.mockImplementation(() => {
      throw new Error('EIO');
    });
    expect(load()).toEqual([]);
  });

  it('skips entries that are not directories', async () => {
    const load = await freshLoad();
    fsMock.existsSync.mockReturnValue(true);
    fsMock.readdirSync.mockReturnValue([dirent('README.md', false), dirent('wave')]);
    fsMock.readFileSync.mockReturnValue(skillMd('wave'));
    const out = load();
    expect(out.map((s) => s.name)).toEqual(['wave']);
    expect(fsMock.readFileSync).toHaveBeenCalledTimes(1);
  });

  it('skips directories without a SKILL.md', async () => {
    const load = await freshLoad();
    fsMock.existsSync.mockImplementation((p) => {
      if (isSkillsDir(p)) return true;
      return !String(p).includes('empty-dir');
    });
    fsMock.readdirSync.mockReturnValue([dirent('empty-dir'), dirent('wave')]);
    fsMock.readFileSync.mockReturnValue(skillMd('wave'));
    expect(load().map((s) => s.name)).toEqual(['wave']);
  });

  it('skips a directory whose SKILL.md read throws, keeping the rest', async () => {
    const load = await freshLoad();
    fsMock.existsSync.mockReturnValue(true);
    fsMock.readdirSync.mockReturnValue([dirent('bad'), dirent('good')]);
    fsMock.readFileSync.mockImplementation((p) => {
      if (String(p).includes('bad')) throw new Error('EACCES');
      return skillMd('good');
    });
    expect(load().map((s) => s.name)).toEqual(['good']);
  });

  it('skips a directory whose per-file existsSync throws, keeping the rest', async () => {
    const load = await freshLoad();
    fsMock.existsSync.mockImplementation((p) => {
      if (isSkillsDir(p)) return true;
      if (String(p).includes('cursed')) throw new Error('EPERM');
      return true;
    });
    fsMock.readdirSync.mockReturnValue([dirent('cursed'), dirent('fine')]);
    fsMock.readFileSync.mockReturnValue(skillMd('fine'));
    expect(load().map((s) => s.name)).toEqual(['fine']);
  });

  it('skips files that parse to null (blank SKILL.md)', async () => {
    const load = await freshLoad();
    fsMock.existsSync.mockReturnValue(true);
    fsMock.readdirSync.mockReturnValue([dirent('blank'), dirent('ok')]);
    fsMock.readFileSync.mockImplementation((p) =>
      String(p).includes('blank') ? '   \n  ' : skillMd('ok')
    );
    expect(load().map((s) => s.name)).toEqual(['ok']);
  });

  it('returns [] when every entry is skipped', async () => {
    const load = await freshLoad();
    fsMock.existsSync.mockImplementation((p) => isSkillsDir(p));
    fsMock.readdirSync.mockReturnValue([dirent('a'), dirent('b')]);
    expect(load()).toEqual([]);
  });
});

describe('skillsFs.loadSkillsFromDisk — parsing and ordering', () => {
  it('parses frontmatter into the shared skill shape', async () => {
    const load = await freshLoad();
    fsMock.existsSync.mockReturnValue(true);
    fsMock.readdirSync.mockReturnValue([dirent('wave')]);
    fsMock.readFileSync.mockReturnValue(
      skillMd('wave', 'triggers: hello, hi\nsubskills: [move-arm, move-hand-and-fingers]\ndisable-model-invocation: true\n')
    );
    const [skill] = load();
    expect(skill).toEqual({
      name: 'wave',
      description: 'Test skill wave.',
      category: 'gesture',
      disableModelInvocation: true,
      triggers: ['hello', 'hi'],
      subskills: ['move-arm', 'move-hand-and-fingers'],
      body: 'Body of wave.',
    });
  });

  it('falls back to the directory name when frontmatter has no name', async () => {
    const load = await freshLoad();
    fsMock.existsSync.mockReturnValue(true);
    fsMock.readdirSync.mockReturnValue([dirent('dir-name-skill')]);
    fsMock.readFileSync.mockReturnValue('Just a body, no frontmatter.');
    const [skill] = load();
    expect(skill.name).toBe('dir-name-skill');
    expect(skill.body).toBe('Just a body, no frontmatter.');
    expect(skill.triggers).toEqual([]);
    expect(skill.subskills).toEqual([]);
    expect(skill.disableModelInvocation).toBe(false);
  });

  it('sorts skills by name regardless of directory order', async () => {
    const load = await freshLoad();
    fsMock.existsSync.mockReturnValue(true);
    fsMock.readdirSync.mockReturnValue([dirent('zeta'), dirent('alpha'), dirent('mid')]);
    fsMock.readFileSync.mockImplementation((p) => {
      const dir = String(p).split(/[\\/]/).at(-2);
      return skillMd(dir);
    });
    expect(load().map((s) => s.name)).toEqual(['alpha', 'mid', 'zeta']);
  });
});

describe('skillsFs.loadSkillsFromDisk — caching', () => {
  it('caches the catalog after the first load', async () => {
    const load = await freshLoad();
    fsMock.existsSync.mockReturnValue(true);
    fsMock.readdirSync.mockReturnValue([dirent('wave')]);
    fsMock.readFileSync.mockReturnValue(skillMd('wave'));
    const first = load();
    const second = load();
    expect(second).toBe(first);
    expect(fsMock.readdirSync).toHaveBeenCalledTimes(1);
  });

  it('BRAIN_SKILLS_NOCACHE=1 forces a re-read on every call', async () => {
    process.env.BRAIN_SKILLS_NOCACHE = '1';
    const load = await freshLoad();
    fsMock.existsSync.mockReturnValue(true);
    fsMock.readdirSync.mockReturnValue([dirent('wave')]);
    fsMock.readFileSync.mockReturnValue(skillMd('wave'));
    const first = load();
    const second = load();
    expect(second).not.toBe(first);
    expect(second).toEqual(first);
    expect(fsMock.readdirSync).toHaveBeenCalledTimes(2);
  });

  it('a cache built earlier is bypassed once BRAIN_SKILLS_NOCACHE is set', async () => {
    const load = await freshLoad();
    fsMock.existsSync.mockReturnValue(true);
    fsMock.readdirSync.mockReturnValue([dirent('wave')]);
    fsMock.readFileSync.mockReturnValue(skillMd('wave'));
    load();
    expect(fsMock.readdirSync).toHaveBeenCalledTimes(1);
    process.env.BRAIN_SKILLS_NOCACHE = '1';
    load();
    expect(fsMock.readdirSync).toHaveBeenCalledTimes(2);
  });
});
