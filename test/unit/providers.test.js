// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  PROVIDERS,
  DEFAULT_PROVIDER,
  resolveProvider,
  defaultModelFor,
  listProviders,
  callLLM,
} from '../../src/agent/providers.js';

/** A fetch Response stub. */
function res(body, { ok = true, status = 200, jsonThrows = false, textThrows = false, text } = {}) {
  return {
    ok,
    status,
    async json() {
      if (jsonThrows) throw new Error('parse');
      return body;
    },
    async text() {
      if (textThrows) throw new Error('no text');
      return text != null ? text : JSON.stringify(body);
    },
  };
}

/** A fetch that resolves the given Response and records its calls. */
function okFetch(response) {
  return vi.fn().mockResolvedValue(response);
}

/** Parse the JSON body of the Nth fetch call. */
function bodyOf(fetchMock, n = 0) {
  return JSON.parse(fetchMock.mock.calls[n][1].body);
}

beforeEach(() => {
  vi.unstubAllGlobals();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('providers.js — presets', () => {
  it('DEFAULT_PROVIDER is openai', () => {
    expect(DEFAULT_PROVIDER).toBe('openai');
  });

  it('PROVIDERS contains the documented backends', () => {
    expect(Object.keys(PROVIDERS).sort()).toEqual(
      ['anthropic', 'custom', 'groq', 'ollama', 'openai', 'openrouter'].sort()
    );
  });

  it('resolveProvider returns the preset for a known id', () => {
    expect(resolveProvider('groq').id).toBe('groq');
  });

  it.each([['unknown'], [undefined], ['']])('resolveProvider falls back to custom for %s', (id) => {
    expect(resolveProvider(id).id).toBe('custom');
  });

  it('defaultModelFor returns the default model or empty', () => {
    expect(defaultModelFor('openai')).toBe('gpt-4o-mini');
    expect(defaultModelFor('custom')).toBe('');
  });

  it('listProviders maps presets with copied model arrays', () => {
    const list = listProviders();
    expect(list.map((p) => p.id).sort()).toEqual(Object.keys(PROVIDERS).sort());
    const openai = list.find((p) => p.id === 'openai');
    expect(openai).toMatchObject({ label: 'OpenAI', requiresKey: true, baseURL: 'https://api.openai.com/v1' });
    // The models array must be a copy, not the preset's own array.
    expect(openai.models).not.toBe(PROVIDERS.openai.models);
    expect(openai.models).toEqual(PROVIDERS.openai.models);
  });
});

describe('callLLM — configuration guards', () => {
  it('throws when no baseURL can be resolved', async () => {
    await expect(callLLM({ provider: 'custom' }, [])).rejects.toThrow(/no baseURL for provider "custom"/);
  });

  it('uses the provider name in the no-baseURL message', async () => {
    await expect(callLLM({}, [])).rejects.toThrow(/provider "custom"/);
  });

  it('throws when no model can be resolved (named provider)', async () => {
    await expect(callLLM({ provider: 'custom', baseURL: 'http://x' }, [])).rejects.toThrow(
      /no model selected for provider "custom"/
    );
  });

  it('labels the no-model error "custom" when provider is unset', async () => {
    await expect(callLLM({ baseURL: 'http://x' }, [])).rejects.toThrow(
      /no model selected for provider "custom"/
    );
  });

  it('applies all default parameters when called with no arguments', async () => {
    await expect(callLLM()).rejects.toThrow(/no baseURL/);
  });

  it('defaults a registered preset without a kind to the openai protocol', async () => {
    // PROVIDERS is exported + extensible; a user-registered preset may omit kind.
    PROVIDERS.kindless = { id: 'kindless', baseURL: 'http://kindless', defaultModel: 'm', requiresKey: false, models: [] };
    try {
      const f = okFetch(res({ choices: [{ message: { content: 'x' } }] }));
      vi.stubGlobal('fetch', f);
      await callLLM({ provider: 'kindless' }, []);
      expect(f.mock.calls[0][0]).toBe('http://kindless/chat/completions');
    } finally {
      delete PROVIDERS.kindless;
    }
  });
});

describe('callLLM — OpenAI-compatible', () => {
  it('posts to /chat/completions and returns the message content', async () => {
    const f = okFetch(res({ choices: [{ message: { content: 'hello' } }] }));
    vi.stubGlobal('fetch', f);
    const out = await callLLM(
      { provider: 'openai', apiKey: 'sk-key', model: 'gpt-4o-mini' },
      [{ role: 'system', content: 'sys' }, { role: 'user', content: 'u' }]
    );
    expect(out).toBe('hello');
    expect(f.mock.calls[0][0]).toBe('https://api.openai.com/v1/chat/completions');
    const opts = f.mock.calls[0][1];
    expect(opts.method).toBe('POST');
    expect(opts.headers.Authorization).toBe('Bearer sk-key');
    expect(opts.headers['Content-Type']).toBe('application/json');
    const body = bodyOf(f);
    expect(body).toMatchObject({ model: 'gpt-4o-mini', stream: false, temperature: 0.2, max_tokens: 1024 });
    expect(body.messages).toEqual([
      { role: 'system', content: 'sys' },
      { role: 'user', content: 'u' },
    ]);
  });

  it('omits the Authorization header when there is no apiKey', async () => {
    const f = okFetch(res({ choices: [{ message: { content: 'x' } }] }));
    vi.stubGlobal('fetch', f);
    await callLLM({ provider: 'ollama' }, [{ role: 'user', content: 'hi' }]);
    expect(f.mock.calls[0][1].headers.Authorization).toBeUndefined();
  });

  it('trims a trailing slash from the baseURL override', async () => {
    const f = okFetch(res({ choices: [{ message: { content: 'x' } }] }));
    vi.stubGlobal('fetch', f);
    await callLLM({ provider: 'custom', baseURL: 'http://host/v1///', model: 'm' }, []);
    expect(f.mock.calls[0][0]).toBe('http://host/v1/chat/completions');
  });

  it('honors timeout/maxTokens/temperature opts when finite', async () => {
    const f = okFetch(res({ choices: [{ message: { content: 'x' } }] }));
    vi.stubGlobal('fetch', f);
    await callLLM({ provider: 'ollama' }, [], { maxTokens: 8, temperature: 0, timeoutMs: 5 });
    expect(bodyOf(f)).toMatchObject({ max_tokens: 8, temperature: 0 });
  });

  it('falls back to defaults for non-finite opts', async () => {
    const f = okFetch(res({ choices: [{ message: { content: 'x' } }] }));
    vi.stubGlobal('fetch', f);
    await callLLM({ provider: 'ollama' }, [], { maxTokens: NaN, temperature: 'x', timeoutMs: undefined });
    expect(bodyOf(f)).toMatchObject({ max_tokens: 1024, temperature: 0.2 });
  });

  it('maps a non-200 to an HTTP error with a scrubbed detail', async () => {
    vi.stubGlobal('fetch', okFetch(res(null, { ok: false, status: 401, text: 'bad key sk-abcdefgh1234' })));
    await expect(callLLM({ provider: 'openai', apiKey: 'k', model: 'm' }, [])).rejects.toThrow(/HTTP 401: bad key sk-\*\*\*/);
  });

  it('omits the colon when the error body is empty', async () => {
    vi.stubGlobal('fetch', okFetch(res(null, { ok: false, status: 500, text: '' })));
    await expect(callLLM({ provider: 'openai', apiKey: 'k', model: 'm' }, [])).rejects.toThrow(/^HTTP 500$/);
  });

  it('handles an error body whose .text() throws', async () => {
    vi.stubGlobal('fetch', okFetch(res(null, { ok: false, status: 503, textThrows: true })));
    await expect(callLLM({ provider: 'openai', apiKey: 'k', model: 'm' }, [])).rejects.toThrow(/^HTTP 503$/);
  });

  it('throws on invalid JSON in a 200 response', async () => {
    vi.stubGlobal('fetch', okFetch(res(null, { jsonThrows: true })));
    await expect(callLLM({ provider: 'openai', apiKey: 'k', model: 'm' }, [])).rejects.toThrow(/invalid JSON response from provider/);
  });

  it.each([
    ['missing choices', {}],
    ['empty choices', { choices: [] }],
    ['no message', { choices: [{}] }],
    ['empty content', { choices: [{ message: { content: '' } }] }],
    ['whitespace content', { choices: [{ message: { content: '   ' } }] }],
    ['non-string content', { choices: [{ message: { content: 5 } }] }],
  ])('throws "empty completion" for %s', async (_l, body) => {
    vi.stubGlobal('fetch', okFetch(res(body)));
    await expect(callLLM({ provider: 'openai', apiKey: 'k', model: 'm' }, [])).rejects.toThrow(/empty completion from provider/);
  });

  it('wraps a generic fetch failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('boom')));
    await expect(callLLM({ provider: 'openai', apiKey: 'k', model: 'm' }, [])).rejects.toThrow(/request failed: boom/);
  });

  it('tolerates null messages (sends an empty list)', async () => {
    const f = okFetch(res({ choices: [{ message: { content: 'x' } }] }));
    vi.stubGlobal('fetch', f);
    await callLLM({ provider: 'openai', apiKey: 'k', model: 'm' }, null);
    expect(bodyOf(f).messages).toEqual([]);
  });

  it('reports an AbortError as a timeout', async () => {
    const err = new Error('aborted');
    err.name = 'AbortError';
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(err));
    await expect(callLLM({ provider: 'openai', apiKey: 'k', model: 'm' }, [])).rejects.toThrow(/request failed: timed out/);
  });
});

describe('callLLM — Anthropic', () => {
  it('posts to /v1/messages and concatenates text blocks', async () => {
    const f = okFetch(res({ content: [{ type: 'text', text: 'a' }, { type: 'image' }, { type: 'text', text: 'b' }] }));
    vi.stubGlobal('fetch', f);
    const out = await callLLM(
      { provider: 'anthropic', apiKey: 'ak', model: 'claude-3-5-haiku-latest' },
      [
        { role: 'system', content: 'sys1' },
        { role: 'system', content: 'sys2' },
        { role: 'user', content: 'u' },
        { role: 'assistant', content: 'a' },
        { role: 'tool', content: 'becomes user' },
        { role: 'user', content: 5 },
      ]
    );
    expect(out).toBe('ab');
    expect(f.mock.calls[0][0]).toBe('https://api.anthropic.com/v1/messages');
    const headers = f.mock.calls[0][1].headers;
    expect(headers['x-api-key']).toBe('ak');
    expect(headers['anthropic-version']).toBe('2023-06-01');
    expect(headers['anthropic-dangerous-direct-browser-access']).toBe('true');
    const body = bodyOf(f);
    expect(body.system).toBe('sys1\n\nsys2');
    expect(body.messages).toEqual([
      { role: 'user', content: 'u' },
      { role: 'assistant', content: 'a' },
      { role: 'user', content: 'becomes user' },
    ]);
  });

  it('omits system + sends a placeholder user message when there are none', async () => {
    const f = okFetch(res({ content: [{ type: 'text', text: 'ok' }] }));
    vi.stubGlobal('fetch', f);
    await callLLM({ provider: 'anthropic', apiKey: 'ak', model: 'm' }, []);
    const body = bodyOf(f);
    expect(body.system).toBeUndefined();
    expect(body.messages).toEqual([{ role: 'user', content: '' }]);
  });

  it('maps a non-200 to a scrubbed HTTP error', async () => {
    vi.stubGlobal('fetch', okFetch(res(null, { ok: false, status: 429, text: 'rate sk-xxxxxxxx99' })));
    await expect(callLLM({ provider: 'anthropic', apiKey: 'k', model: 'm' }, [])).rejects.toThrow(/HTTP 429: rate sk-\*\*\*/);
  });

  it('omits the colon when the Anthropic error body is empty', async () => {
    vi.stubGlobal('fetch', okFetch(res(null, { ok: false, status: 500, text: '' })));
    await expect(callLLM({ provider: 'anthropic', apiKey: 'k', model: 'm' }, [])).rejects.toThrow(/^HTTP 500$/);
  });

  it('tolerates null messages (placeholder user turn, empty system)', async () => {
    const f = okFetch(res({ content: [{ type: 'text', text: 'ok' }] }));
    vi.stubGlobal('fetch', f);
    await callLLM({ provider: 'anthropic', apiKey: 'k', model: 'm' }, null);
    const body = bodyOf(f);
    expect(body.system).toBeUndefined();
    expect(body.messages).toEqual([{ role: 'user', content: '' }]);
  });

  it('skips messages without string content when splitting system turns', async () => {
    const f = okFetch(res({ content: [{ type: 'text', text: 'ok' }] }));
    vi.stubGlobal('fetch', f);
    await callLLM({ provider: 'anthropic', apiKey: 'k', model: 'm' }, [
      null,
      { role: 'user' },
      { role: 'user', content: 7 },
      { role: 'user', content: 'real' },
    ]);
    expect(bodyOf(f).messages).toEqual([{ role: 'user', content: 'real' }]);
  });

  it('throws on invalid Anthropic JSON', async () => {
    vi.stubGlobal('fetch', okFetch(res(null, { jsonThrows: true })));
    await expect(callLLM({ provider: 'anthropic', apiKey: 'k', model: 'm' }, [])).rejects.toThrow(/invalid JSON response from Anthropic/);
  });

  it.each([
    ['no content array', {}],
    ['no text blocks', { content: [{ type: 'image' }] }],
    ['whitespace-only text', { content: [{ type: 'text', text: '   ' }] }],
  ])('throws "empty completion from Anthropic" for %s', async (_l, body) => {
    vi.stubGlobal('fetch', okFetch(res(body)));
    await expect(callLLM({ provider: 'anthropic', apiKey: 'k', model: 'm' }, [])).rejects.toThrow(/empty completion from Anthropic/);
  });

  it('reports an AbortError as a timeout', async () => {
    const err = new Error('aborted');
    err.name = 'AbortError';
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(err));
    await expect(callLLM({ provider: 'anthropic', apiKey: 'k', model: 'm' }, [])).rejects.toThrow(/request failed: timed out/);
  });

  it('wraps a generic Anthropic fetch failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('neterr')));
    await expect(callLLM({ provider: 'anthropic', apiKey: 'k', model: 'm' }, [])).rejects.toThrow(/request failed: neterr/);
  });
});

describe('callLLM — abort signal handling', () => {
  it('aborts immediately when the supplied signal is already aborted', async () => {
    const ac = new AbortController();
    ac.abort();
    vi.stubGlobal(
      'fetch',
      vi.fn((url, { signal }) => new Promise((_resolve, reject) => {
        if (signal.aborted) {
          const e = new Error('aborted');
          e.name = 'AbortError';
          reject(e);
        }
      }))
    );
    await expect(
      callLLM({ provider: 'openai', apiKey: 'k', model: 'm' }, [], { signal: ac.signal })
    ).rejects.toThrow(/timed out/);
  });

  it('aborts when the supplied signal fires later (onAbort)', async () => {
    const ac = new AbortController();
    vi.stubGlobal(
      'fetch',
      vi.fn((url, { signal }) => new Promise((_resolve, reject) => {
        signal.addEventListener('abort', () => {
          const e = new Error('aborted');
          e.name = 'AbortError';
          reject(e);
        });
      }))
    );
    const p = callLLM({ provider: 'openai', apiKey: 'k', model: 'm' }, [], { signal: ac.signal });
    ac.abort();
    await expect(p).rejects.toThrow(/timed out/);
  });

  it('removes its abort listener after a successful call', async () => {
    const ac = new AbortController();
    const remove = vi.spyOn(ac.signal, 'removeEventListener');
    vi.stubGlobal('fetch', okFetch(res({ choices: [{ message: { content: 'x' } }] })));
    await callLLM({ provider: 'openai', apiKey: 'k', model: 'm' }, [], { signal: ac.signal });
    expect(remove).toHaveBeenCalled();
  });

  it('aborts via the internal timeout timer', async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      'fetch',
      vi.fn((url, { signal }) => new Promise((_resolve, reject) => {
        signal.addEventListener('abort', () => {
          const e = new Error('aborted');
          e.name = 'AbortError';
          reject(e);
        });
      }))
    );
    const p = callLLM({ provider: 'openai', apiKey: 'k', model: 'm' }, [], { timeoutMs: 1000 });
    const assertion = expect(p).rejects.toThrow(/timed out/);
    await vi.advanceTimersByTimeAsync(1000);
    await assertion;
  });
});
