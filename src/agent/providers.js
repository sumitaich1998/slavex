// =============================================================================
// agent/providers.js  —  provider-agnostic, OpenAI-compatible LLM client
// =============================================================================
// One small fetch-based client that talks to many BYO-key LLM backends. Most are
// OpenAI chat/completions compatible; Anthropic uses its own /v1/messages shape
// (mapped here). Works in the browser (Quest 3 WebXR) and Node 20+ (PC proxy) —
// it only uses `fetch` + `AbortController`, both globally available in each.
//
//   callLLM({ provider, baseURL, apiKey, model }, messages, opts) -> string
//
// SECURITY: the apiKey is sent ONLY in the request auth header. It is NEVER
// logged, never echoed in errors, and never put in a URL.
// =============================================================================

/**
 * Built-in provider presets. Each: a base URL, a default + suggested model list,
 * the wire protocol ("openai" | "anthropic"), and whether a key is required.
 * Users can override baseURL/model per-call (and "custom" expects a baseURL).
 */
export const PROVIDERS = {
  openai: {
    id: 'openai',
    label: 'OpenAI',
    baseURL: 'https://api.openai.com/v1',
    kind: 'openai',
    requiresKey: true,
    defaultModel: 'gpt-4o-mini',
    models: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini', 'gpt-4.1', 'o4-mini'],
    keyHelp: 'platform.openai.com/api-keys',
  },
  anthropic: {
    id: 'anthropic',
    label: 'Anthropic (Claude)',
    baseURL: 'https://api.anthropic.com',
    kind: 'anthropic',
    requiresKey: true,
    defaultModel: 'claude-3-5-haiku-latest',
    models: ['claude-3-5-haiku-latest', 'claude-3-5-sonnet-latest', 'claude-3-7-sonnet-latest'],
    keyHelp: 'console.anthropic.com/settings/keys',
  },
  openrouter: {
    id: 'openrouter',
    label: 'OpenRouter',
    baseURL: 'https://openrouter.ai/api/v1',
    kind: 'openai',
    requiresKey: true,
    defaultModel: 'openai/gpt-4o-mini',
    models: [
      'openai/gpt-4o-mini',
      'anthropic/claude-3.5-sonnet',
      'google/gemini-2.0-flash-001',
      'meta-llama/llama-3.3-70b-instruct',
    ],
    keyHelp: 'openrouter.ai/keys',
  },
  groq: {
    id: 'groq',
    label: 'Groq',
    baseURL: 'https://api.groq.com/openai/v1',
    kind: 'openai',
    requiresKey: true,
    defaultModel: 'llama-3.3-70b-versatile',
    models: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'mixtral-8x7b-32768'],
    keyHelp: 'console.groq.com/keys',
  },
  ollama: {
    id: 'ollama',
    label: 'Ollama (local)',
    baseURL: 'http://localhost:11434/v1',
    kind: 'openai',
    requiresKey: false,
    defaultModel: 'llama3.1',
    models: ['llama3.1', 'llama3.2', 'qwen2.5', 'mistral'],
    keyHelp: 'ollama.com — runs locally, no key needed',
  },
  custom: {
    id: 'custom',
    label: 'Custom (OpenAI-compatible)',
    baseURL: '',
    kind: 'openai',
    requiresKey: false,
    defaultModel: '',
    models: [],
    keyHelp: 'Any OpenAI-compatible /chat/completions endpoint',
  },
};

export const DEFAULT_PROVIDER = 'openai';
const DEFAULT_TIMEOUT_MS = 60000;
const DEFAULT_MAX_TOKENS = 1024;

/** Resolve a provider id to its preset (falls back to "custom"). */
export function resolveProvider(id) {
  return PROVIDERS[id] || PROVIDERS.custom;
}

/** The default model for a provider id (or '' if none). */
export function defaultModelFor(id) {
  return resolveProvider(id).defaultModel || '';
}

/** A list of presets for UI rendering (id + label + helpers). */
export function listProviders() {
  return Object.values(PROVIDERS).map((p) => ({
    id: p.id,
    label: p.label,
    requiresKey: p.requiresKey,
    defaultModel: p.defaultModel,
    models: p.models.slice(),
    keyHelp: p.keyHelp,
    baseURL: p.baseURL,
  }));
}

function trimTrailingSlash(s) {
  return String(s || '').replace(/\/+$/, '');
}

/** Split chat messages into a single system string + the non-system turns. */
function splitSystem(messages) {
  const sys = [];
  const rest = [];
  for (const m of messages || []) {
    if (!m || typeof m.content !== 'string') continue;
    if (m.role === 'system') sys.push(m.content);
    else rest.push({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content });
  }
  return { system: sys.join('\n\n'), messages: rest };
}

/**
 * Call an LLM and return the assistant's text content (a string).
 *
 * @param {{provider?:string, baseURL?:string, apiKey?:string, model?:string}} settings
 * @param {Array<{role:string, content:string}>} messages  OpenAI-style messages
 * @param {{timeoutMs?:number, maxTokens?:number, temperature?:number, signal?:AbortSignal}} [opts]
 * @returns {Promise<string>} assistant text (never the raw envelope)
 * @throws {Error} on network / HTTP / parse failure (message contains NO apiKey)
 */
export async function callLLM(settings = {}, messages = [], opts = {}) {
  const preset = resolveProvider(settings.provider);
  const kind = preset.kind || 'openai';
  const baseURL = trimTrailingSlash(settings.baseURL || preset.baseURL);
  const model = settings.model || preset.defaultModel;
  const apiKey = settings.apiKey || '';

  if (!baseURL) throw new Error(`no baseURL for provider "${settings.provider || 'custom'}"`);
  if (!model) throw new Error(`no model selected for provider "${settings.provider || 'custom'}"`);

  const timeoutMs = Number.isFinite(opts.timeoutMs) ? opts.timeoutMs : DEFAULT_TIMEOUT_MS;
  const maxTokens = Number.isFinite(opts.maxTokens) ? opts.maxTokens : DEFAULT_MAX_TOKENS;
  const temperature = Number.isFinite(opts.temperature) ? opts.temperature : 0.2;

  // Timeout via an internal AbortController, chained to any caller-supplied signal.
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  if (opts.signal) {
    if (opts.signal.aborted) controller.abort();
    else opts.signal.addEventListener('abort', onAbort, { once: true });
  }
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    if (kind === 'anthropic') {
      return await callAnthropic({ baseURL, apiKey, model, maxTokens, temperature }, messages, controller.signal);
    }
    return await callOpenAICompatible({ baseURL, apiKey, model, maxTokens, temperature }, messages, controller.signal);
  } finally {
    clearTimeout(timer);
    if (opts.signal) opts.signal.removeEventListener('abort', onAbort);
  }
}

// --- OpenAI-compatible (openai, openrouter, groq, ollama, custom) -------------
async function callOpenAICompatible({ baseURL, apiKey, model, maxTokens, temperature }, messages, signal) {
  const url = `${baseURL}/chat/completions`;
  const headers = { 'Content-Type': 'application/json' };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

  const body = {
    model,
    messages: (messages || []).map((m) => ({ role: m.role, content: m.content })),
    temperature,
    max_tokens: maxTokens,
    stream: false,
  };

  let res;
  try {
    res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body), signal });
  } catch (err) {
    throw new Error(`request failed: ${err && err.name === 'AbortError' ? 'timed out' : err.message}`);
  }
  if (!res.ok) {
    const detail = await safeErrorBody(res);
    throw new Error(`HTTP ${res.status}${detail ? `: ${detail}` : ''}`);
  }

  let data;
  try {
    data = await res.json();
  } catch {
    throw new Error('invalid JSON response from provider');
  }

  const content = data && data.choices && data.choices[0] && data.choices[0].message
    ? data.choices[0].message.content
    : undefined;
  if (typeof content !== 'string' || !content.trim()) {
    throw new Error('empty completion from provider');
  }
  return content;
}

// --- Anthropic (/v1/messages) ------------------------------------------------
async function callAnthropic({ baseURL, apiKey, model, maxTokens, temperature }, messages, signal) {
  const url = `${baseURL}/v1/messages`;
  const headers = {
    'Content-Type': 'application/json',
    'x-api-key': apiKey,
    'anthropic-version': '2023-06-01',
    // Allow direct calls from a browser origin (Anthropic gates this behind a header).
    'anthropic-dangerous-direct-browser-access': 'true',
  };
  const { system, messages: rest } = splitSystem(messages);

  const body = {
    model,
    max_tokens: maxTokens,
    temperature,
    system: system || undefined,
    messages: rest.length ? rest : [{ role: 'user', content: '' }],
  };

  let res;
  try {
    res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body), signal });
  } catch (err) {
    throw new Error(`request failed: ${err && err.name === 'AbortError' ? 'timed out' : err.message}`);
  }
  if (!res.ok) {
    const detail = await safeErrorBody(res);
    throw new Error(`HTTP ${res.status}${detail ? `: ${detail}` : ''}`);
  }

  let data;
  try {
    data = await res.json();
  } catch {
    throw new Error('invalid JSON response from Anthropic');
  }

  const text = Array.isArray(data && data.content)
    ? data.content.filter((b) => b && b.type === 'text').map((b) => b.text).join('')
    : '';
  if (!text.trim()) throw new Error('empty completion from Anthropic');
  return text;
}

/**
 * Read an error response body for diagnostics — bounded, and SCRUBBED so a key
 * accidentally echoed by a provider never lands in our logs/messages.
 */
async function safeErrorBody(res) {
  try {
    const t = (await res.text()) || '';
    return t.replace(/sk-[A-Za-z0-9_\-]{8,}/g, 'sk-***').slice(0, 200);
  } catch {
    return '';
  }
}
