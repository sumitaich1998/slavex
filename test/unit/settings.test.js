import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  SETTINGS_KEY,
  DEFAULTS,
  normalizeSettings,
  loadSettings,
  saveSettings,
  clearSettings,
  isConfigured,
  redactSettings,
} from '../../src/agent/settings.js';

beforeEach(() => {
  localStorage.clear();
});

describe('settings.js — constants', () => {
  it('SETTINGS_KEY', () => {
    expect(SETTINGS_KEY).toBe('slavex.settings');
  });
  it('DEFAULTS shape (frozen)', () => {
    expect(DEFAULTS).toEqual({
      provider: 'openai',
      model: 'gpt-4o-mini',
      apiKey: '',
      baseURL: '',
      useProxy: false,
    });
    expect(Object.isFrozen(DEFAULTS)).toBe(true);
  });
});

describe('normalizeSettings', () => {
  it.each([
    ['undefined', undefined],
    ['null', null],
    ['a string', 'x'],
    ['a number', 5],
  ])('coerces %s to defaults', (_l, raw) => {
    expect(normalizeSettings(raw)).toEqual({
      provider: 'openai',
      model: 'gpt-4o-mini',
      apiKey: '',
      baseURL: '',
      useProxy: false,
    });
  });

  it('keeps a provided provider and resolves its default model', () => {
    expect(normalizeSettings({ provider: 'anthropic' }).model).toBe('claude-3-5-haiku-latest');
  });

  it('falls back to the default provider for an empty provider string', () => {
    expect(normalizeSettings({ provider: '' }).provider).toBe('openai');
  });

  it('keeps a non-empty model string', () => {
    expect(normalizeSettings({ model: 'gpt-4o' }).model).toBe('gpt-4o');
  });

  it('uses empty model for a provider with no default (custom) and no model', () => {
    expect(normalizeSettings({ provider: 'custom' }).model).toBe('');
  });

  it('keeps apiKey only when a string', () => {
    expect(normalizeSettings({ apiKey: 'sk-x' }).apiKey).toBe('sk-x');
    expect(normalizeSettings({ apiKey: 123 }).apiKey).toBe('');
  });

  it('trims baseURL and defaults non-strings to empty', () => {
    expect(normalizeSettings({ baseURL: '  http://x  ' }).baseURL).toBe('http://x');
    expect(normalizeSettings({ baseURL: 5 }).baseURL).toBe('');
  });

  it('coerces useProxy to a boolean', () => {
    expect(normalizeSettings({ useProxy: 1 }).useProxy).toBe(true);
    expect(normalizeSettings({ useProxy: 0 }).useProxy).toBe(false);
  });
});

describe('loadSettings', () => {
  it('returns a DEFAULTS copy when nothing is stored', () => {
    const s = loadSettings();
    expect(s).toEqual({ ...DEFAULTS });
    expect(s).not.toBe(DEFAULTS);
  });

  it('returns normalized stored settings', () => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ provider: 'groq', apiKey: 'k', model: 'm' }));
    expect(loadSettings()).toMatchObject({ provider: 'groq', apiKey: 'k', model: 'm', useProxy: false });
  });

  it('falls back to DEFAULTS on malformed JSON', () => {
    localStorage.setItem(SETTINGS_KEY, '{not json');
    expect(loadSettings()).toEqual({ ...DEFAULTS });
  });

  it('returns DEFAULTS when storage access throws (sandboxed)', () => {
    const desc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('denied');
      },
    });
    try {
      expect(loadSettings()).toEqual({ ...DEFAULTS });
    } finally {
      Object.defineProperty(globalThis, 'localStorage', desc);
    }
  });
});

describe('saveSettings', () => {
  it('persists the merged settings and returns them', () => {
    const merged = saveSettings({ provider: 'groq', model: 'llama-3.3-70b-versatile', apiKey: 'k' });
    expect(merged).toMatchObject({ provider: 'groq', apiKey: 'k' });
    expect(JSON.parse(localStorage.getItem(SETTINGS_KEY))).toMatchObject({ provider: 'groq' });
  });

  it('merges over the currently-stored settings', () => {
    saveSettings({ provider: 'groq', model: 'm', apiKey: 'k' });
    const merged = saveSettings({ apiKey: 'k2' });
    expect(merged).toMatchObject({ provider: 'groq', apiKey: 'k2' });
  });

  it('treats a missing partial as empty', () => {
    expect(saveSettings()).toEqual({ ...DEFAULTS });
  });

  it('keeps the in-memory value when setItem throws', () => {
    const spy = vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    const merged = saveSettings({ apiKey: 'k', model: 'm' });
    expect(merged.apiKey).toBe('k');
    spy.mockRestore();
  });
});

describe('clearSettings', () => {
  it('removes the stored settings', () => {
    saveSettings({ apiKey: 'k', model: 'm' });
    clearSettings();
    expect(localStorage.getItem(SETTINGS_KEY)).toBeNull();
  });

  it('swallows removeItem errors', () => {
    const spy = vi.spyOn(localStorage, 'removeItem').mockImplementation(() => {
      throw new Error('x');
    });
    expect(() => clearSettings()).not.toThrow();
    spy.mockRestore();
  });
});

describe('isConfigured', () => {
  it('is true when proxying (server decides)', () => {
    expect(isConfigured({ useProxy: true, provider: 'openai', apiKey: '', model: '' })).toBe(true);
  });

  it('is true for a key-provider with key + model', () => {
    expect(isConfigured({ provider: 'openai', apiKey: 'sk', model: 'gpt-4o-mini' })).toBe(true);
  });

  it('is false for a key-provider missing the key', () => {
    expect(isConfigured({ provider: 'openai', apiKey: '', model: 'gpt-4o-mini' })).toBe(false);
  });

  it('is false when no model is resolvable', () => {
    expect(isConfigured({ provider: 'custom', model: '', baseURL: 'http://x' })).toBe(false);
  });

  it('is true for a keyless provider (ollama) with a model', () => {
    expect(isConfigured({ provider: 'ollama', model: 'llama3.1', apiKey: '' })).toBe(true);
  });

  it('requires a baseURL for the custom provider', () => {
    expect(isConfigured({ provider: 'custom', model: 'm', baseURL: '' })).toBe(false);
    expect(isConfigured({ provider: 'custom', model: 'm', baseURL: 'http://x' })).toBe(true);
  });
});

describe('redactSettings', () => {
  it('masks a present key with its length', () => {
    expect(redactSettings({ provider: 'openai', model: 'm', apiKey: 'sk-1234' }).apiKey).toBe('set(7)');
  });
  it('shows empty for no key', () => {
    expect(redactSettings({ provider: 'ollama', model: 'm', apiKey: '' }).apiKey).toBe('');
  });
});
