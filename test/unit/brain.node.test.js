// @vitest-environment node
// =============================================================================
// server/brain.js — settings precedence, lazy catalog install, agent delegation.
// agent.js + skillsFs.js are mocked; the skill REGISTRY (src/agent/skills.js) is
// real so we can observe what ensureCatalog() actually installs.
// =============================================================================
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const agentMock = vi.hoisted(() => ({
  think: vi.fn(async () => ({ durationMs: 123, say: 'mocked' })),
  fallback: vi.fn(() => ({ durationMs: 1 })),
}));
const skillsFsMock = vi.hoisted(() => ({
  loadSkillsFromDisk: vi.fn(() => []),
}));
vi.mock('../../src/agent/agent.js', () => agentMock);
vi.mock('../../server/skillsFs.js', () => skillsFsMock);

const ENV_KEYS = ['LLM_PROVIDER', 'LLM_BASE_URL', 'LLM_MODEL', 'LLM_API_KEY', 'BRAIN_SKILLS_NOCACHE'];
let envBackup;

beforeEach(() => {
  envBackup = {};
  for (const k of ENV_KEYS) {
    envBackup[k] = process.env[k];
    delete process.env[k];
  }
  agentMock.think.mockClear();
  agentMock.fallback.mockClear();
  skillsFsMock.loadSkillsFromDisk.mockReset();
  skillsFsMock.loadSkillsFromDisk.mockReturnValue([]);
});
afterEach(() => {
  for (const k of ENV_KEYS) {
    if (envBackup[k] === undefined) delete process.env[k];
    else process.env[k] = envBackup[k];
  }
});

/** Fresh brain module (and the matching fresh skills registry) per test. */
async function freshBrain() {
  vi.resetModules();
  const brain = await import('../../server/brain.js');
  const registry = await import('../../src/agent/skills.js');
  return { ...brain, getSkillCatalog: registry.getSkillCatalog };
}

describe('brain.resolveServerSettings — precedence', () => {
  it('client-forwarded fields win over env, and useProxy is always forced off', async () => {
    const { resolveServerSettings } = await freshBrain();
    process.env.LLM_PROVIDER = 'groq';
    process.env.LLM_BASE_URL = 'https://env.example/v1';
    process.env.LLM_MODEL = 'env-model';
    process.env.LLM_API_KEY = 'env-key';
    const out = resolveServerSettings({
      provider: 'anthropic',
      baseURL: 'https://client.example',
      model: 'client-model',
      apiKey: 'client-key',
      useProxy: true,
    });
    expect(out).toEqual({
      provider: 'anthropic',
      baseURL: 'https://client.example',
      model: 'client-model',
      apiKey: 'client-key',
      useProxy: false,
    });
  });

  it('env fills any gap the client leaves empty', async () => {
    const { resolveServerSettings } = await freshBrain();
    process.env.LLM_PROVIDER = 'ollama';
    process.env.LLM_BASE_URL = 'http://localhost:11434/v1';
    process.env.LLM_MODEL = 'llama3.1';
    process.env.LLM_API_KEY = 'secret';
    const out = resolveServerSettings({ model: 'client-model' });
    expect(out).toEqual({
      provider: 'ollama',
      baseURL: 'http://localhost:11434/v1',
      model: 'client-model',
      apiKey: 'secret',
      useProxy: false,
    });
  });

  it('defaults to provider "openai" and empty strings with no client/env config', async () => {
    const { resolveServerSettings } = await freshBrain();
    expect(resolveServerSettings(undefined)).toEqual({
      provider: 'openai',
      baseURL: '',
      model: '',
      apiKey: '',
      useProxy: false,
    });
  });

  it.each([
    ['null', null],
    ['a string', 'nope'],
    ['a number', 42],
    ['a boolean', true],
  ])('tolerates non-object forwarded settings (%s)', async (_label, forwarded) => {
    const { resolveServerSettings } = await freshBrain();
    process.env.LLM_MODEL = 'env-model';
    const out = resolveServerSettings(forwarded);
    expect(out.model).toBe('env-model');
    expect(out.provider).toBe('openai');
    expect(out.useProxy).toBe(false);
  });

  it('treats whitespace-only forwarded fields as missing', async () => {
    const { resolveServerSettings } = await freshBrain();
    process.env.LLM_PROVIDER = 'groq';
    process.env.LLM_API_KEY = 'env-key';
    const out = resolveServerSettings({ provider: '   ', apiKey: '\t' });
    expect(out.provider).toBe('groq');
    expect(out.apiKey).toBe('env-key');
  });

  it('ignores non-string forwarded fields (numbers, objects)', async () => {
    const { resolveServerSettings } = await freshBrain();
    process.env.LLM_MODEL = 'env-model';
    const out = resolveServerSettings({ model: 7, apiKey: { nope: true }, baseURL: [] });
    expect(out.model).toBe('env-model');
    expect(out.apiKey).toBe('');
    expect(out.baseURL).toBe('');
  });

  it('whitespace-only env values are also skipped (returns "")', async () => {
    const { resolveServerSettings } = await freshBrain();
    process.env.LLM_MODEL = '   ';
    expect(resolveServerSettings({}).model).toBe('');
  });
});

describe('brain.think — delegation to the shared agent core', () => {
  it('defaults text to "" and state to {} and forwards merged settings', async () => {
    const { think } = await freshBrain();
    const result = await think(undefined, undefined, undefined);
    expect(result).toEqual({ durationMs: 123, say: 'mocked' });
    expect(agentMock.think).toHaveBeenCalledTimes(1);
    const [text, state, settings] = agentMock.think.mock.calls[0];
    expect(text).toBe('');
    expect(state).toEqual({});
    expect(settings).toEqual({ provider: 'openai', baseURL: '', model: '', apiKey: '', useProxy: false });
  });

  it('passes the command text, state, and client settings through', async () => {
    const { think } = await freshBrain();
    const state = { joints: { Head: [0, 0, 0] } };
    await think('wave', state, { provider: 'groq', model: 'm', apiKey: 'k', useProxy: true });
    const [text, st, settings] = agentMock.think.mock.calls[0];
    expect(text).toBe('wave');
    expect(st).toBe(state);
    expect(settings).toEqual({ provider: 'groq', baseURL: '', model: 'm', apiKey: 'k', useProxy: false });
  });

  it('treats falsy text/state (null, 0, "") as empty defaults', async () => {
    const { think } = await freshBrain();
    await think(null, null);
    expect(agentMock.think.mock.calls[0][0]).toBe('');
    expect(agentMock.think.mock.calls[0][1]).toEqual({});
  });
});

describe('brain.think — lazy skill catalog install', () => {
  it('installs the on-disk catalog into the shared registry on first think()', async () => {
    const { think, getSkillCatalog } = await freshBrain();
    const skills = [{ name: 'wave', description: '', category: '', triggers: [], subskills: [], body: '' }];
    skillsFsMock.loadSkillsFromDisk.mockReturnValue(skills);
    await think('hi', {});
    expect(getSkillCatalog()).toEqual(skills);
  });

  it('installs an EMPTY catalog when the disk loader throws (never propagates)', async () => {
    const { think, getSkillCatalog } = await freshBrain();
    skillsFsMock.loadSkillsFromDisk.mockImplementation(() => {
      throw new Error('disk on fire');
    });
    await expect(think('hi', {})).resolves.toEqual({ durationMs: 123, say: 'mocked' });
    expect(getSkillCatalog()).toEqual([]);
  });

  it('loads from disk only once across multiple think() calls', async () => {
    const { think } = await freshBrain();
    await think('one', {});
    await think('two', {});
    await think('three', {});
    expect(skillsFsMock.loadSkillsFromDisk).toHaveBeenCalledTimes(1);
  });

  it('BRAIN_SKILLS_NOCACHE=1 re-installs the catalog on every think()', async () => {
    process.env.BRAIN_SKILLS_NOCACHE = '1';
    const { think } = await freshBrain();
    await think('one', {});
    await think('two', {});
    expect(skillsFsMock.loadSkillsFromDisk).toHaveBeenCalledTimes(2);
  });
});

describe('brain re-exports', () => {
  it('re-exports the agent fallback', async () => {
    const { fallback } = await freshBrain();
    expect(fallback).toBe(agentMock.fallback);
  });
});
