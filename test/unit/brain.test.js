// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Controllable boundaries: the disk loader and the shared agent think().
const loadSkillsMock = vi.fn(() => []);
const agentThinkMock = vi.fn(async () => ({ durationMs: 500, say: 'mocked' }));

vi.mock('../../server/skillsFs.js', () => ({
  loadSkillsFromDisk: (...a) => loadSkillsMock(...a),
}));
vi.mock('../../src/agent/agent.js', async (orig) => {
  const actual = await orig();
  return { ...actual, think: (...a) => agentThinkMock(...a) };
});

// brain.js is freshly imported per test (it caches catalogReady at module
// level). The skills registry must come from the SAME module registry as that
// fresh brain instance, so import it dynamically alongside.
async function freshBrain() {
  vi.resetModules();
  const brain = await import('../../server/brain.js');
  const skills = await import('../../src/agent/skills.js');
  return { ...brain, skillsMod: skills };
}

const ENV_KEYS = ['LLM_PROVIDER', 'LLM_BASE_URL', 'LLM_MODEL', 'LLM_API_KEY', 'BRAIN_SKILLS_NOCACHE'];
const savedEnv = {};

beforeEach(() => {
  for (const k of ENV_KEYS) {
    savedEnv[k] = process.env[k];
    delete process.env[k];
  }
  loadSkillsMock.mockReset().mockReturnValue([]);
  agentThinkMock.mockReset().mockResolvedValue({ durationMs: 500, say: 'mocked' });
});

afterEach(() => {
  for (const k of ENV_KEYS) {
    if (savedEnv[k] === undefined) delete process.env[k];
    else process.env[k] = savedEnv[k];
  }
});

describe('resolveServerSettings', () => {
  it('uses pure defaults with no forwarded settings and no env', async () => {
    const { resolveServerSettings } = await freshBrain();
    expect(resolveServerSettings(undefined)).toEqual({
      provider: 'openai',
      baseURL: '',
      model: '',
      apiKey: '',
      useProxy: false,
    });
  });

  it.each([[null], ['a string'], [42]])('treats non-object forwarded %s as empty', async (fwd) => {
    const { resolveServerSettings } = await freshBrain();
    expect(resolveServerSettings(fwd).provider).toBe('openai');
  });

  it('prefers non-empty forwarded fields over env', async () => {
    process.env.LLM_PROVIDER = 'groq';
    process.env.LLM_BASE_URL = 'http://env';
    process.env.LLM_MODEL = 'env-model';
    process.env.LLM_API_KEY = 'env-key';
    const { resolveServerSettings } = await freshBrain();
    const out = resolveServerSettings({
      provider: 'anthropic',
      baseURL: 'http://fwd',
      model: 'fwd-model',
      apiKey: 'fwd-key',
      useProxy: true, // must be forced off
    });
    expect(out).toEqual({
      provider: 'anthropic',
      baseURL: 'http://fwd',
      model: 'fwd-model',
      apiKey: 'fwd-key',
      useProxy: false,
    });
  });

  it('falls back to env for empty/whitespace forwarded fields', async () => {
    process.env.LLM_PROVIDER = 'groq';
    process.env.LLM_MODEL = 'env-model';
    process.env.LLM_API_KEY = 'env-key';
    const { resolveServerSettings } = await freshBrain();
    const out = resolveServerSettings({ provider: '   ', model: '', apiKey: undefined });
    expect(out).toMatchObject({ provider: 'groq', model: 'env-model', apiKey: 'env-key' });
  });

  it('ignores non-string forwarded values (firstNonEmpty type guard)', async () => {
    process.env.LLM_MODEL = 'env-model';
    const { resolveServerSettings } = await freshBrain();
    expect(resolveServerSettings({ model: 123 }).model).toBe('env-model');
  });

  it('defaults the provider to openai when both forwarded and env are empty', async () => {
    const { resolveServerSettings } = await freshBrain();
    expect(resolveServerSettings({ provider: '' }).provider).toBe('openai');
  });
});

describe('think — catalog bootstrap + delegation', () => {
  it('installs the disk catalog once and delegates to the shared agent core', async () => {
    const skills = [{ name: 's1', description: '', category: '', disableModelInvocation: false, triggers: [], subskills: [], body: 'b' }];
    loadSkillsMock.mockReturnValue(skills);
    const { think, skillsMod } = await freshBrain();

    const action = await think('wave', { posture: 'standing' }, { apiKey: 'k' });
    expect(action).toEqual({ durationMs: 500, say: 'mocked' });
    expect(loadSkillsMock).toHaveBeenCalledTimes(1);
    expect(skillsMod.getSkillCatalog()).toEqual(skills);

    const [text, state, merged] = agentThinkMock.mock.calls[0];
    expect(text).toBe('wave');
    expect(state).toEqual({ posture: 'standing' });
    expect(merged).toMatchObject({ apiKey: 'k', useProxy: false });
  });

  it('does not reload the catalog on subsequent calls (cached)', async () => {
    const { think } = await freshBrain();
    await think('a', {}, {});
    await think('b', {}, {});
    expect(loadSkillsMock).toHaveBeenCalledTimes(1);
  });

  it('reloads the catalog every call when BRAIN_SKILLS_NOCACHE is set', async () => {
    process.env.BRAIN_SKILLS_NOCACHE = '1';
    const { think } = await freshBrain();
    await think('a', {}, {});
    await think('b', {}, {});
    expect(loadSkillsMock).toHaveBeenCalledTimes(2);
  });

  it('installs an empty catalog when the disk load throws', async () => {
    loadSkillsMock.mockImplementation(() => {
      throw new Error('disk gone');
    });
    const { think, skillsMod } = await freshBrain();
    skillsMod.setSkillCatalog([{ name: 'stale', body: '' }]);
    const action = await think('wave', {}, {});
    expect(action).toBeTruthy();
    expect(skillsMod.getSkillCatalog()).toEqual([]);
  });

  it('coerces empty text and state defaults', async () => {
    const { think } = await freshBrain();
    await think(undefined, undefined, undefined);
    const [text, state] = agentThinkMock.mock.calls[0];
    expect(text).toBe('');
    expect(state).toEqual({});
  });

  it('coerces falsy text/state while keeping explicit values', async () => {
    const { think } = await freshBrain();
    await think('', null, {});
    const [text, state] = agentThinkMock.mock.calls[0];
    expect(text).toBe('');
    expect(state).toEqual({});
  });
});

describe('fallback re-export', () => {
  it('re-exports the deterministic interpreter from the agent core', async () => {
    const { fallback } = await freshBrain();
    expect(typeof fallback).toBe('function');
    expect(fallback('wave', {}).sequence).toBeTruthy();
  });
});
