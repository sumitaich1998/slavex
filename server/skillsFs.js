// =============================================================================
// server/skillsFs.js  —  Node-only skill loader (reads .cursor/skills/ from disk)
// =============================================================================
// The shared selection/catalog logic lives in src/agent/skills.js and is PURE
// (it operates on an in-memory array). This tiny Node-only module is the other
// half: it reads `.cursor/skills/<name>/SKILL.md` off disk and parses each with
// the SHARED parser, producing the array the rest of the agent consumes. The
// browser gets the same array from a prebuilt skills.json (scripts/build-skills.js)
// — both paths use the SAME parser, so they agree exactly. Never throws.
// =============================================================================

import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { parseSkill } from '../src/agent/skills.js';

// .cursor/skills lives at the repo root; this file lives in server/.
const SKILLS_DIR = fileURLToPath(new URL('../.cursor/skills/', import.meta.url));

// Skills change rarely and reading them is the slow part, so cache after the first
// load. Set BRAIN_SKILLS_NOCACHE=1 to disable (e.g. while authoring new skills).
let cache = null;

/**
 * Read & parse every `.cursor/skills/<name>/SKILL.md`. Cached after first load.
 * A missing directory or a malformed file is skipped, never thrown.
 * @returns {Array<{name:string, description:string, category:string,
 *   disableModelInvocation:boolean, triggers:string[], subskills:string[], body:string}>}
 */
export function loadSkillsFromDisk() {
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
        if (parsed) skills.push(parsed);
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
