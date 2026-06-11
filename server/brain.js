// =============================================================================
// server/brain.js  —  server-side think(), running the SHARED slave-agent core.
// =============================================================================
// The old brain spawned the proprietary `cursor-agent` CLI. That dependency is
// GONE. The server now runs the SAME portable agent core the browser uses
// (src/agent/*): it builds the prompt, calls a BYO-key OpenAI-compatible LLM, and
// falls back deterministically on any failure. The server path exists so PC users
// can PROXY their command through Express (settings.useProxy) to dodge browser
// CORS or keep their key off the client.
//
// Settings precedence: any non-empty field the client forwards wins; otherwise
// the server's own env (LLM_PROVIDER / LLM_BASE_URL / LLM_MODEL / LLM_API_KEY) is
// used. The server always calls the LLM DIRECTLY (useProxy is forced off so it can
// never recurse into its own proxy). think() never throws.
// =============================================================================

import { setSkillCatalog } from '../src/agent/skills.js';
import { think as agentThink, fallback } from '../src/agent/agent.js';
import { loadSkillsFromDisk } from './skillsFs.js';

// Install the in-memory skill catalog from disk once (the shared prompt builder
// reads it via the registry). Reading 951 files is the slow part; do it lazily on
// the first command and reuse thereafter.
let catalogReady = false;
function ensureCatalog() {
  if (catalogReady && !process.env.BRAIN_SKILLS_NOCACHE) return;
  try {
    setSkillCatalog(loadSkillsFromDisk());
  } catch {
    setSkillCatalog([]);
  }
  catalogReady = true;
}

/** First non-empty string of the candidates (trimmed), else ''. */
function firstNonEmpty(...vals) {
  for (const v of vals) {
    if (typeof v === 'string' && v.trim()) return v;
  }
  return '';
}

/**
 * Merge the client-forwarded settings over the server's env config. Forwarded
 * non-empty fields win; env fills the gaps. useProxy is always forced false.
 * @param {object} forwarded settings sent by the client (may be undefined)
 * @returns {{provider:string, baseURL:string, model:string, apiKey:string, useProxy:false}}
 */
export function resolveServerSettings(forwarded) {
  const f = forwarded && typeof forwarded === 'object' ? forwarded : {};
  return {
    provider: firstNonEmpty(f.provider, process.env.LLM_PROVIDER) || 'openai',
    baseURL: firstNonEmpty(f.baseURL, process.env.LLM_BASE_URL),
    model: firstNonEmpty(f.model, process.env.LLM_MODEL),
    apiKey: firstNonEmpty(f.apiKey, process.env.LLM_API_KEY),
    useProxy: false,
  };
}

/**
 * @param {string} text     user command
 * @param {object} state    compact body state from the client
 * @param {object} [settings] client-forwarded BYO-key settings (optional)
 * @returns {Promise<object>} a normalized Action (never throws)
 */
export async function think(text, state, settings) {
  ensureCatalog();
  const merged = resolveServerSettings(settings);
  return agentThink(text || '', state || {}, merged);
}

// Re-export the deterministic interpreter for callers/tests that want it directly.
export { fallback };
