// @vitest-environment node
// =============================================================================
// Integration: server/skillsFs.js against the REAL .cursor/skills/ tree.
// Verifies the on-disk catalog parses, is sorted, and that caching behaves.
// =============================================================================
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { loadSkillsFromDisk } from '../../server/skillsFs.js';

let envBackup;
beforeEach(() => {
  envBackup = process.env.BRAIN_SKILLS_NOCACHE;
  delete process.env.BRAIN_SKILLS_NOCACHE;
});
afterEach(() => {
  if (envBackup === undefined) delete process.env.BRAIN_SKILLS_NOCACHE;
  else process.env.BRAIN_SKILLS_NOCACHE = envBackup;
});

describe('loadSkillsFromDisk — real catalog', () => {
  it('loads a large, well-formed catalog from .cursor/skills/', () => {
    const skills = loadSkillsFromDisk();
    expect(skills.length).toBeGreaterThan(100);
    for (const s of skills) {
      expect(typeof s.name).toBe('string');
      expect(s.name.length).toBeGreaterThan(0);
      expect(typeof s.description).toBe('string');
      expect(typeof s.category).toBe('string');
      expect(typeof s.disableModelInvocation).toBe('boolean');
      expect(Array.isArray(s.triggers)).toBe(true);
      expect(Array.isArray(s.subskills)).toBe(true);
      expect(typeof s.body).toBe('string');
    }
  });

  it('contains known skills from the repo library', () => {
    const names = new Set(loadSkillsFromDisk().map((s) => s.name));
    expect(names.has('a-skip')).toBe(true);
    expect(names.has('air-guitar')).toBe(true);
    expect(names.has('airplane-balance')).toBe(true);
  });

  it('is sorted by name', () => {
    const names = loadSkillsFromDisk().map((s) => s.name);
    const sorted = [...names].sort((a, b) => a.localeCompare(b));
    expect(names).toEqual(sorted);
  });

  it('returns the cached array on repeat calls', () => {
    const a = loadSkillsFromDisk();
    const b = loadSkillsFromDisk();
    expect(b).toBe(a);
  });

  it('re-reads (same content, new array) with BRAIN_SKILLS_NOCACHE=1', () => {
    const a = loadSkillsFromDisk();
    process.env.BRAIN_SKILLS_NOCACHE = '1';
    const b = loadSkillsFromDisk();
    expect(b).not.toBe(a);
    expect(b.map((s) => s.name)).toEqual(a.map((s) => s.name));
  });
});
