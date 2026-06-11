// =============================================================================
// scripts/build-skills.js  —  bundle .cursor/skills/*/SKILL.md -> public/skills.json
// =============================================================================
// The browser can't read the filesystem, so it can't load the ~951 skills the way
// the Node side does. This prebuild step reads them ALL (via the same Node loader +
// shared parser) and writes a single `public/skills.json` that Vite serves at
// `/skills.json`. The frontend fetches it ONCE at boot and installs it as the
// in-memory catalog (setSkillCatalog) — much lighter than inlining ~951 SKILL.md
// bodies into the JS bundle, and the Node side keeps reading the FS directly.
//
// Wired into npm: runs before `vite build` (see package.json "build") and before
// `dev` (the "predev" hook), so skills.json always exists for the browser.
// =============================================================================

import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { loadSkillsFromDisk } from '../server/skillsFs.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const OUT_DIR = join(ROOT, 'public');
export const OUT_FILE = join(OUT_DIR, 'skills.json');

/**
 * Bundle the on-disk skills into a single JSON file the browser can fetch.
 * Pure-ish + injectable so it can be unit-tested without touching the real tree:
 * pass your own `skills`, `outDir`, and `log` to control inputs/outputs.
 * @param {{skills?:Array, outDir?:string, log?:{log:Function, warn:Function}}} [opts]
 * @returns {{count:number, kb:number, file:string, json:string}}
 */
export function buildSkills({ skills = loadSkillsFromDisk(), outDir = OUT_DIR, log = console } = {}) {
  const json = JSON.stringify(skills);
  const file = join(outDir, 'skills.json');

  mkdirSync(outDir, { recursive: true });
  writeFileSync(file, json);

  const kb = Math.round(json.length / 1024);
  log.log(`[build-skills] wrote ${skills.length} skills -> public/skills.json (${kb} KB)`);

  if (!skills.length) {
    log.warn('[build-skills] WARNING: 0 skills found under .cursor/skills/ — the browser catalog will be empty (the agent still works via deterministic fallback).');
  }

  return { count: skills.length, kb, file, json };
}

// Auto-run only when invoked directly (node scripts/build-skills.js / the predev
// + build hooks). Guarded so importing it for tests has no filesystem side effects.
/* v8 ignore start */
function invokedDirectly() {
  try {
    return !!process.argv[1] && process.argv[1].endsWith('build-skills.js');
  } catch {
    return false;
  }
}
if (invokedDirectly()) buildSkills();
/* v8 ignore stop */
