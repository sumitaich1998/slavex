// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  DEFAULTS,
  loadSettings,
  saveSettings,
  clearSettings,
} from '../../src/agent/settings.js';

// Model a storage-less runtime (classic Node / locked-down contexts): stub the
// global to undefined so `typeof localStorage !== 'undefined'` is false and
// storage() returns null. (Node >=22 otherwise ships an experimental global.)
describe('settings.js without a Storage (Node)', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', undefined);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('loadSettings returns DEFAULTS', () => {
    expect(loadSettings()).toEqual({ ...DEFAULTS });
  });

  it('saveSettings returns the merged value but does not persist', () => {
    const merged = saveSettings({ provider: 'groq', model: 'm', apiKey: 'k' });
    expect(merged).toMatchObject({ provider: 'groq', apiKey: 'k' });
    // Still defaults on the next load — nothing was persisted anywhere.
    expect(loadSettings()).toEqual({ ...DEFAULTS });
  });

  it('clearSettings is a no-op', () => {
    expect(() => clearSettings()).not.toThrow();
  });
});

describe('settings.js when accessing the Storage global throws', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('falls back to defaults (sandboxed-iframe style throw)', () => {
    // `typeof localStorage` invokes the accessor — make it throw to cover the
    // storage() catch branch.
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('denied');
      },
    });
    try {
      expect(loadSettings()).toEqual({ ...DEFAULTS });
      expect(saveSettings({ apiKey: 'k' }).apiKey).toBe('k');
      expect(() => clearSettings()).not.toThrow();
    } finally {
      delete globalThis.localStorage;
    }
  });
});
