// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildSkills, OUT_DIR, OUT_FILE } from '../../scripts/build-skills.js';

const mkSkill = (name) => ({
  name,
  description: 'd',
  category: 'c',
  disableModelInvocation: false,
  triggers: [],
  subskills: [],
  body: 'b',
});

let tmp;
beforeEach(() => {
  tmp = mkdtempSync(join(tmpdir(), 'slavex-skills-'));
});
afterEach(() => {
  rmSync(tmp, { recursive: true, force: true });
});

describe('buildSkills', () => {
  it('writes skills.json into the given outDir and reports stats', () => {
    const log = { log: vi.fn(), warn: vi.fn() };
    const skills = [mkSkill('alpha'), mkSkill('beta')];
    const out = buildSkills({ skills, outDir: tmp, log });

    expect(out.count).toBe(2);
    expect(out.file).toBe(join(tmp, 'skills.json'));
    expect(out.json).toBe(JSON.stringify(skills));
    expect(out.kb).toBe(Math.round(out.json.length / 1024));
    expect(JSON.parse(readFileSync(out.file, 'utf8'))).toEqual(skills);
    expect(log.log).toHaveBeenCalledWith(expect.stringContaining('wrote 2 skills'));
    expect(log.warn).not.toHaveBeenCalled();
  });

  it('creates a missing nested outDir (mkdir recursive)', () => {
    const nested = join(tmp, 'deep', 'er');
    const out = buildSkills({ skills: [mkSkill('x')], outDir: nested, log: { log: vi.fn(), warn: vi.fn() } });
    expect(existsSync(out.file)).toBe(true);
  });

  it('warns loudly when zero skills are found', () => {
    const log = { log: vi.fn(), warn: vi.fn() };
    const out = buildSkills({ skills: [], outDir: tmp, log });
    expect(out.count).toBe(0);
    expect(log.warn).toHaveBeenCalledWith(expect.stringContaining('0 skills found'));
    expect(readFileSync(out.file, 'utf8')).toBe('[]');
  });

  it('defaults to the real disk loader, public/ outDir, and console logging', () => {
    // The default run is the actual predev step: reads .cursor/skills (951 dirs)
    // and (re)writes the gitignored public/skills.json.
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const out = buildSkills();
      expect(out.file).toBe(OUT_FILE);
      expect(OUT_FILE).toBe(join(OUT_DIR, 'skills.json'));
      expect(out.count).toBeGreaterThan(900); // the bundled skill library
      expect(existsSync(OUT_FILE)).toBe(true);
      const parsed = JSON.parse(readFileSync(OUT_FILE, 'utf8'));
      expect(parsed).toHaveLength(out.count);
      expect(parsed[0]).toHaveProperty('name');
      expect(parsed[0]).toHaveProperty('body');
      expect(logSpy).toHaveBeenCalledWith(expect.stringContaining(`wrote ${out.count} skills`));
    } finally {
      logSpy.mockRestore();
      warnSpy.mockRestore();
    }
  });
});
