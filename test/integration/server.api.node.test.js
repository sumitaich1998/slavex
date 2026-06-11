// @vitest-environment node
// =============================================================================
// Integration: the REAL Express app -> REAL server brain -> REAL shared agent
// core, with NO LLM configured. Every request must resolve deterministically via
// the keyword fallback, with zero network traffic (fetch is booby-trapped).
// =============================================================================
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../server/index.js';
import { think, resolveServerSettings } from '../../server/brain.js';
import { fallback } from '../../src/agent/fallback.js';
import { normalizeAction } from '../../src/protocol.js';
import { getSkillCatalog } from '../../src/agent/skills.js';

const ENV_KEYS = ['LLM_PROVIDER', 'LLM_BASE_URL', 'LLM_MODEL', 'LLM_API_KEY'];
let envBackup;
let fetchSpy;
let logSpy;
let warnSpy;

beforeEach(() => {
  envBackup = {};
  for (const k of ENV_KEYS) {
    envBackup[k] = process.env[k];
    delete process.env[k];
  }
  // Any real network attempt is a test failure, not a flaky timeout.
  fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('network disabled in tests'));
  logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
  warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  for (const k of ENV_KEYS) {
    if (envBackup[k] === undefined) delete process.env[k];
    else process.env[k] = envBackup[k];
  }
  fetchSpy.mockRestore();
  logSpy.mockRestore();
  warnSpy.mockRestore();
});

describe('POST /api/command — unconfigured server falls back deterministically', () => {
  it('answers a sit command with the deterministic sit action', async () => {
    const res = await request(createApp()).post('/api/command').send({ text: 'please sit down' }).expect(200);
    expect(res.body.action).toEqual(normalizeAction(fallback('please sit down', {})));
    expect(res.body.action.say).toContain('Sitting');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('answers a wave command with the looping wave sequence', async () => {
    const res = await request(createApp()).post('/api/command').send({ text: 'wave hello' }).expect(200);
    expect(res.body.action.sequence).toBeTruthy();
    expect(res.body.action.sequence.loop).toBe(2);
    expect(res.body.action.sequence.frames).toHaveLength(3);
    expect(res.body.action.durationMs).toBe(1600);
  });

  it('uses the client-provided state to resolve walk targets', async () => {
    const res = await request(createApp())
      .post('/api/command')
      .send({ text: 'walk to the sofa', state: { locations: ['sofa', 'desk'] } })
      .expect(200);
    expect(res.body.action.moveTo).toEqual({ target: 'sofa' });
  });

  it('answers an unknown command with the shrug default', async () => {
    const res = await request(createApp()).post('/api/command').send({ text: 'fly to the moon' }).expect(200);
    expect(res.body.action.say).toBe('(brain unavailable)');
    expect(res.body.action.durationMs).toBe(600);
  });

  it('an empty body still resolves to a valid normalized action', async () => {
    const res = await request(createApp()).post('/api/command').send({}).expect(200);
    expect(res.body.action.durationMs).toBeGreaterThanOrEqual(100);
    expect(res.body.action.durationMs).toBeLessThanOrEqual(12000);
  });

  it('client settings with useProxy:true cannot recurse (forced direct)', async () => {
    const res = await request(createApp())
      .post('/api/command')
      .send({ text: 'stand', settings: { useProxy: true } })
      .expect(200);
    // useProxy is forced off server-side; with no key configured the fallback runs.
    expect(res.body.action.say).toContain('Standing');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('installs the real on-disk skill catalog as a side effect', async () => {
    await request(createApp()).post('/api/command').send({ text: 'hi there' }).expect(200);
    expect(getSkillCatalog().length).toBeGreaterThan(100);
  });
});

describe('server think() — direct invocation parity', () => {
  it('think() output matches the route output for the same command', async () => {
    const direct = await think('t-pose', {});
    const viaRoute = await request(createApp()).post('/api/command').send({ text: 't-pose' }).expect(200);
    expect(viaRoute.body.action).toEqual(direct);
  });

  it('resolveServerSettings reflects a scrubbed environment', () => {
    expect(resolveServerSettings({})).toEqual({
      provider: 'openai',
      baseURL: '',
      model: '',
      apiKey: '',
      useProxy: false,
    });
  });
});

describe('GET /api/health — liveness', () => {
  it('responds ok', async () => {
    const res = await request(createApp()).get('/api/health').expect(200);
    expect(res.body).toEqual({ ok: true });
  });
});
