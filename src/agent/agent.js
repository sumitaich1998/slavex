// =============================================================================
// agent/agent.js  —  the portable "slave-agent" brain: think() -> Action
// =============================================================================
// This is our own, open-source, BYO-key replacement for the old cursor-agent
// brain. It runs UNCHANGED in the browser (Quest 3 WebXR) and Node (PC proxy):
//
//   think(text, state, settings, opts) -> Promise<Action>   (NEVER throws)
//
// Flow:
//   1. If settings.useProxy -> POST to the Express /api/command proxy (keeps the
//      key off the client / avoids browser CORS). The server runs THIS SAME core.
//   2. Otherwise call the LLM directly via providers.callLLM with messages built
//      by prompt.js (progressive-disclosure skills from the in-memory catalog).
//   3. Robustly extract the JSON Action from the model text (strip code fences,
//      else slice the first balanced {...}), then normalizeAction() it.
//   4. On ANY error — no key, network, bad JSON, etc. — fall back to the
//      deterministic keyword interpreter so the pipeline always produces a valid
//      Action.
// =============================================================================

import { normalizeAction } from '../protocol.js';
import { API_BASE } from '../config.js';
import { buildMessages } from './prompt.js';
import { getSkillCatalog } from './skills.js';
import { callLLM } from './providers.js';
import { isConfigured } from './settings.js';
import { fallback } from './fallback.js';

/**
 * Turn a natural-language command into a normalized Action.
 *
 * @param {string} text  the user's command
 * @param {object} state compact body state (from PoseEngine.getStateSummary())
 * @param {object} settings BYO-key settings { provider, model, apiKey, baseURL, useProxy }
 * @param {{skills?:Array, apiBase?:string, timeoutMs?:number, fetchImpl?:Function}} [opts]
 * @returns {Promise<object>} a normalized Action (never throws)
 */
export async function think(text, state, settings = {}, opts = {}) {
  const cmd = String(text || '');
  const st = state || {};

  try {
    if (settings && settings.useProxy) {
      return await thinkViaProxy(cmd, st, settings, opts);
    }
    return await thinkDirect(cmd, st, settings, opts);
  } catch (err) {
    // think() must never throw — a last-resort guard around the whole pipeline.
    console.warn(`[agent] think() failed (${safeMsg(err)}); using deterministic fallback`);
    return normalizeAction(fallback(cmd, st));
  }
}

// --- direct: call the LLM from wherever we are (browser or node) --------------
async function thinkDirect(text, state, settings, opts) {
  // No usable configuration -> deterministic fallback (don't even try the network).
  if (!isConfigured(settings)) {
    return normalizeAction(fallback(text, state));
  }

  const skills = Array.isArray(opts.skills) ? opts.skills : getSkillCatalog();
  const messages = buildMessages(text, state, skills);

  try {
    const content = await callLLM(settings, messages, {
      timeoutMs: opts.timeoutMs,
      signal: opts.signal,
    });
    const action = extractAction(content);
    if (!action) throw new Error('no JSON Action found in model output');
    return normalizeAction(action);
  } catch (err) {
    console.warn(`[agent] LLM call failed (${safeMsg(err)}); using deterministic fallback`);
    return normalizeAction(fallback(text, state));
  }
}

// --- proxy: let the Express server run the agent (server-side key / no CORS) ---
async function thinkViaProxy(text, state, settings, opts) {
  const apiBase = typeof opts.apiBase === 'string' ? opts.apiBase : API_BASE;
  const doFetch = opts.fetchImpl || fetch;

  // The server runs the SAME core; force useProxy:false in the forwarded settings
  // so it calls the LLM directly (and can never recurse back into the proxy).
  const forwarded = { ...settings, useProxy: false };

  try {
    const res = await doFetch(`${apiBase}/api/command`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, state, settings: forwarded }),
      signal: opts.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const action = data && data.action ? data.action : null;
    if (!action) throw new Error('proxy returned no action');
    return normalizeAction(action);
  } catch (err) {
    console.warn(`[agent] proxy call failed (${safeMsg(err)}); using deterministic fallback`);
    return normalizeAction(fallback(text, state));
  }
}

// -----------------------------------------------------------------------------
// JSON extraction — robust against code fences and prose around the object.
// -----------------------------------------------------------------------------
/** Pull the Action object out of free-form model text, or null. */
export function extractAction(content) {
  if (typeof content !== 'string') return null;
  let s = content.trim();

  // Strip a fenced ```json ... ``` (or ``` ... ```) block if present.
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence && fence[1]) s = fence[1].trim();

  return parseJsonLoose(s);
}

/** Try strict JSON, then fall back to the first balanced {...} substring. */
function parseJsonLoose(s) {
  // Defensive only: extractAction() already type-guards, so `s` is always a
  // string here (kept in case this private helper gains other call sites).
  /* v8 ignore next */
  if (typeof s !== 'string') return null;
  try {
    return JSON.parse(s);
  } catch {
    const sliced = sliceBalancedJson(s);
    if (!sliced) return null;
    try {
      return JSON.parse(sliced);
    } catch {
      return null;
    }
  }
}

/** Return the first balanced {...} substring, ignoring braces inside strings. */
function sliceBalancedJson(s) {
  // Defensive only: parseJsonLoose() is the sole caller and always passes a
  // string (mirrors the guard above).
  /* v8 ignore next */
  if (typeof s !== 'string') return null;
  const start = s.indexOf('{');
  if (start < 0) return null;
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < s.length; i++) {
    const c = s[i];
    if (inStr) {
      if (esc) esc = false;
      else if (c === '\\') esc = true;
      else if (c === '"') inStr = false;
    } else if (c === '"') inStr = true;
    else if (c === '{') depth++;
    else if (c === '}') {
      depth--;
      if (depth === 0) return s.slice(start, i + 1);
    }
  }
  return null;
}

/** Error message scrubbed of anything key-shaped (defensive; we never pass keys here). */
function safeMsg(err) {
  const m = (err && err.message) || String(err || 'unknown');
  return m.replace(/sk-[A-Za-z0-9_\-]{8,}/g, 'sk-***').slice(0, 200);
}

// Re-export the fallback so the server (and tests) can reach it via the agent.
export { fallback } from './fallback.js';
