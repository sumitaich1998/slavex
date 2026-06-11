// =============================================================================
// agent/settings.js  —  BYO-key settings model (localStorage-backed)
// =============================================================================
// The user's own LLM configuration: which provider, which model, their API key,
// an optional custom baseURL, and whether to route through the Express proxy
// (keeps the key off the client / dodges browser CORS).
//
//   loadSettings()        -> Settings        (merged over DEFAULTS; never throws)
//   saveSettings(partial) -> Settings        (persists; returns the merged value)
//   isConfigured(s)       -> boolean         (enough to call the LLM directly?)
//   clearSettings()                          (wipe persisted settings)
//
// Settings shape: { provider, model, apiKey, baseURL, useProxy }
//
// SECURITY: the apiKey lives in localStorage (BYO-key, client-side by design) and
// is NEVER logged by this module. Treat it as a secret everywhere downstream.
// Safe in Node (no localStorage): load/save degrade to in-memory defaults.
// =============================================================================

import { DEFAULT_PROVIDER, defaultModelFor, resolveProvider } from './providers.js';

export const SETTINGS_KEY = 'slavex.settings';

export const DEFAULTS = Object.freeze({
  provider: DEFAULT_PROVIDER, // 'openai'
  model: defaultModelFor(DEFAULT_PROVIDER),
  apiKey: '',
  baseURL: '', // '' = use the provider preset's baseURL
  useProxy: false, // true = POST to /api/command (server holds/forwards the key)
});

/** Best-effort access to a Storage; returns null in non-browser/locked contexts. */
function storage() {
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch {
    /* access can throw in sandboxed iframes / privacy modes */
  }
  return null;
}

/** Coerce any partial blob into a clean, fully-populated Settings object. */
export function normalizeSettings(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const provider = typeof r.provider === 'string' && r.provider ? r.provider : DEFAULTS.provider;
  const preset = resolveProvider(provider);
  return {
    provider,
    model: typeof r.model === 'string' && r.model ? r.model : preset.defaultModel || '',
    apiKey: typeof r.apiKey === 'string' ? r.apiKey : '',
    baseURL: typeof r.baseURL === 'string' ? r.baseURL.trim() : '',
    useProxy: !!r.useProxy,
  };
}

/** Load persisted settings merged over the defaults. Never throws. */
export function loadSettings() {
  const s = storage();
  if (!s) return { ...DEFAULTS };
  try {
    const raw = s.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULTS };
    return normalizeSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULTS };
  }
}

/**
 * Merge `partial` into the current settings and persist. Returns the merged
 * Settings. In Node (no storage) it just returns the merged value.
 * @param {Partial<typeof DEFAULTS>} partial
 */
export function saveSettings(partial) {
  const merged = normalizeSettings({ ...loadSettings(), ...(partial || {}) });
  const s = storage();
  if (s) {
    try {
      s.setItem(SETTINGS_KEY, JSON.stringify(merged));
    } catch {
      /* storage full / unavailable — keep going with the in-memory value */
    }
  }
  return merged;
}

/** Wipe persisted settings (does not affect already-held in-memory copies). */
export function clearSettings() {
  const s = storage();
  if (!s) return;
  try {
    s.removeItem(SETTINGS_KEY);
  } catch {
    /* ignore */
  }
}

/**
 * Is this configuration enough to actually call an LLM?
 *   - useProxy: the server decides (it may hold a server-side key) -> true.
 *   - providers that require a key: need a non-empty apiKey AND a model.
 *   - keyless providers (e.g. ollama / a local custom endpoint): need a model
 *     and (for custom) a baseURL.
 * Used to decide whether to show the first-run Settings screen and whether the
 * agent should attempt a live call vs. the deterministic fallback.
 */
export function isConfigured(settings) {
  const s = normalizeSettings(settings);
  if (s.useProxy) return true;
  const preset = resolveProvider(s.provider);
  if (!s.model) return false;
  if (preset.requiresKey && !s.apiKey) return false;
  if (s.provider === 'custom' && !(s.baseURL || '').trim()) return false;
  return true;
}

/** A redacted, log-safe view of settings (apiKey masked). NEVER log raw settings. */
export function redactSettings(settings) {
  const s = normalizeSettings(settings);
  return { ...s, apiKey: s.apiKey ? `set(${s.apiKey.length})` : '' };
}
