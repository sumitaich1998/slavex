// @vitest-environment node
// =============================================================================
// scripts/build-skills.js — bundles the skill catalog into public/skills.json.
// The disk loader is mocked (injectable seam); writes go to a temp directory
// except the one no-args test, which performs the REAL prebuild (identical
// bytes to `npm run build:skills`, so the repo state is preserved).
// =============================================================================
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, readFileSync, existsSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const skillsFsMock = vi.hoisted(() => ({
  loadSkillsFromDisk: vi.fn(() => []),
}));
vi.mock('../../server/skillsFs.js', () => skillsFsMock);

import { buildSkills, OUT_DIR, OUT_FILE } from '../../scripts/build-skills.js';

/** A tiny fake skill record. */
function skill(name, body = `Body of ${name}.`) {
  return { name, description: `d-${name}`, category: 'gesture', disableModelInvocation: false, triggers: [], subskills: [], body };
}

/** A log double matching the console interface buildSkills uses. */
function fakeLog() {
  return { log: vi.fn(), warn: vi.fn() };
}

let tmp;
beforeEach(() => {
  tmp = mkdtempSync(join(tmpdir(), 'slavex-build-skills-'));
  skillsFsMock.loadSkillsFromDisk.mockReset();
  skillsFsMock.loadSkillsFromDisk.mockReturnValue([]);
});
afterEach(() => {
  rmSync(tmp, { recursive: true, force: true });
});

describe('buildSkills — output file', () => {
  it('writes skills.json into the target directory and round-trips the data', () => {
    const skills = [skill('alpha'), skill('beta')];
    const log = fakeLog();
    const out = buildSkills({ skills, outDir: tmp, log });

    expect(out.file).toBe(join(tmp, 'skills.json'));
    expect(existsSync(out.file)).toBe(true);
    expect(JSON.parse(readFileSync(out.file, 'utf8'))).toEqual(skills);
    expect(out.json).toBe(JSON.stringify(skills));
  });

  it('creates nested output directories recursively', () => {
    const nested = join(tmp, 'a', 'b', 'c');
    const out = buildSkills({ skills: [skill('x')], outDir: nested, log: fakeLog() });
    expect(existsSync(out.file)).toBe(true);
    expect(statSync(nested).isDirectory()).toBe(true);
  });

  it('overwrites an existing skills.json on rebuild', () => {
    buildSkills({ skills: [skill('first')], outDir: tmp, log: fakeLog() });
    buildSkills({ skills: [skill('second')], outDir: tmp, log: fakeLog() });
    const parsed = JSON.parse(readFileSync(join(tmp, 'skills.json'), 'utf8'));
    expect(parsed.map((s) => s.name)).toEqual(['second']);
  });
});

describe('buildSkills — return value and logging', () => {
  it('reports count, rounded KB, file and json', () => {
    const skills = [skill('big', 'x'.repeat(4096))];
    const out = buildSkills({ skills, outDir: tmp, log: fakeLog() });
    expect(out.count).toBe(1);
    expect(out.kb).toBe(Math.round(out.json.length / 1024));
    expect(out.kb).toBeGreaterThanOrEqual(4);
  });

  it('logs the success line with count and size', () => {
    const log = fakeLog();
    buildSkills({ skills: [skill('a'), skill('b'), skill('c')], outDir: tmp, log });
    expect(log.log).toHaveBeenCalledTimes(1);
    expect(log.log.mock.calls[0][0]).toMatch(/^\[build-skills\] wrote 3 skills -> public\/skills\.json \(\d+ KB\)$/);
    expect(log.warn).not.toHaveBeenCalled();
  });

  it('warns (but still writes) when zero skills are found', () => {
    const log = fakeLog();
    const out = buildSkills({ skills: [], outDir: tmp, log });
    expect(out.count).toBe(0);
    expect(out.kb).toBe(0);
    expect(out.json).toBe('[]');
    expect(readFileSync(out.file, 'utf8')).toBe('[]');
    expect(log.warn).toHaveBeenCalledTimes(1);
    expect(log.warn.mock.calls[0][0]).toContain('WARNING: 0 skills found');
  });
});

describe('buildSkills — defaults', () => {
  it('defaults skills to loadSkillsFromDisk()', () => {
    const skills = [skill('from-disk')];
    skillsFsMock.loadSkillsFromDisk.mockReturnValue(skills);
    const out = buildSkills({ outDir: tmp, log: fakeLog() });
    expect(skillsFsMock.loadSkillsFromDisk).toHaveBeenCalledTimes(1);
    expect(JSON.parse(out.json)).toEqual(skills);
  });

  it('exports OUT_DIR/public and OUT_FILE within it', () => {
    expect(OUT_DIR.endsWith(`${join('x', 'public').slice(1)}`)).toBe(true);
    expect(OUT_FILE).toBe(join(OUT_DIR, 'skills.json'));
  });

  it('no-args call performs the real prebuild (real loader, public/, console)', async () => {
    // Restore the REAL disk loader so the write to public/skills.json is exactly
    // what `npm run build:skills` produces — the repo artifact stays correct.
    const actual = await vi.importActual('../../server/skillsFs.js');
    skillsFsMock.loadSkillsFromDisk.mockImplementation(actual.loadSkillsFromDisk);
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const out = buildSkills();
      expect(out.file).toBe(OUT_FILE);
      expect(existsSync(OUT_FILE)).toBe(true);
      const parsed = JSON.parse(readFileSync(OUT_FILE, 'utf8'));
      expect(Array.isArray(parsed)).toBe(true);
      expect(parsed.length).toBe(out.count);
      expect(out.count).toBeGreaterThan(0);
      expect(logSpy).toHaveBeenCalledTimes(1);
    } finally {
      logSpy.mockRestore();
      warnSpy.mockRestore();
    }
  });
});
