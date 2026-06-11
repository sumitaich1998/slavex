// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock ONLY the LLM client boundary; everything else stays real.
const callLLMMock = vi.fn();
vi.mock('../../src/agent/providers.js', async (orig) => {
  const actual = await orig();
  return { ...actual, callLLM: (...a) => callLLMMock(...a) };
});

import { think, extractAction, fallback } from '../../src/agent/agent.js';
import { setSkillCatalog } from '../../src/agent/skills.js';
import { DEFAULT_DURATION_MS } from '../../src/protocol.js';

// A settings object that passes isConfigured() for direct calls.
const CONFIGURED = { provider: 'openai', apiKey: 'sk-test', model: 'gpt-4o-mini', useProxy: false };

let warnSpy;
beforeEach(() => {
  callLLMMock.mockReset();
  warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  warnSpy.mockRestore();
  setSkillCatalog([]);
  vi.unstubAllGlobals();
});

describe('extractAction', () => {
  it.each([[null], [undefined], [42], [{}]])('returns null for non-string %s', (v) => {
    expect(extractAction(v)).toBeNull();
  });

  it('parses plain strict JSON', () => {
    expect(extractAction('{"durationMs":500}')).toEqual({ durationMs: 500 });
  });

  it('parses a ```json fenced block', () => {
    expect(extractAction('Here:\n```json\n{"say":"hi"}\n```\nDone.')).toEqual({ say: 'hi' });
  });

  it('parses a bare ``` fenced block (case-insensitive fence)', () => {
    expect(extractAction('```\n{"say":"hi"}\n```')).toEqual({ say: 'hi' });
    expect(extractAction('```JSON\n{"say":"hi"}\n```')).toEqual({ say: 'hi' });
  });

  it('ignores an empty fence and falls through to brace slicing', () => {
    // fence matches but group 1 is empty -> fence[1] falsy -> original string kept.
    expect(extractAction('``````{"a":1}')).toEqual({ a: 1 });
  });

  it('slices the first balanced object out of surrounding prose', () => {
    expect(extractAction('Sure! {"pose":{"Head":[1,2,3]}} hope that helps')).toEqual({
      pose: { Head: [1, 2, 3] },
    });
  });

  it('handles nested braces and braces inside strings', () => {
    expect(extractAction('x {"say":"curly } brace","n":{"m":1}} y')).toEqual({
      say: 'curly } brace',
      n: { m: 1 },
    });
  });

  it('handles escaped quotes inside strings', () => {
    expect(extractAction('{"say":"she said \\"hi\\" {ok}"}')).toEqual({ say: 'she said "hi" {ok}' });
  });

  it('tracks escape sequences while slicing (prose-wrapped escaped quotes)', () => {
    // Strict JSON.parse fails on the prose, so the balanced-slice path must walk
    // through \" without ending the string, and ignore the } inside it.
    const content = 'note: {"say":"esc \\" and } inside"} trailing';
    expect(extractAction(content)).toEqual({ say: 'esc " and } inside' });
  });

  it('handles a double backslash before a closing quote while slicing', () => {
    const content = 'x {"say":"ends with backslash \\\\"} y';
    expect(extractAction(content)).toEqual({ say: 'ends with backslash \\' });
  });

  it('returns null when there is no opening brace', () => {
    expect(extractAction('no json here')).toBeNull();
  });

  it('returns null for an unbalanced object', () => {
    expect(extractAction('{"a": {"b": 1}')).toBeNull();
  });

  it('returns null when the balanced slice still is not valid JSON', () => {
    expect(extractAction('{not: valid json}')).toBeNull();
  });

  it('returns null for an empty string', () => {
    expect(extractAction('')).toBeNull();
  });
});

describe('think — unconfigured direct path', () => {
  it('uses the deterministic fallback without calling the LLM', async () => {
    const action = await think('wave', {}, {});
    expect(callLLMMock).not.toHaveBeenCalled();
    expect(action.sequence).toBeTruthy();
    expect(action.say).toMatch(/brain offline/);
    expect(action.durationMs).toBe(1600);
  });

  it.each([[undefined], [null]])('defaults settings %s to {}', async (settings) => {
    const action = await think('sit down', {}, settings);
    expect(action.root).toEqual({ y: -0.45 });
  });

  it('coerces a non-string command and missing state', async () => {
    const action = await think(undefined, undefined, {});
    expect(action.durationMs).toBe(600); // shrug
  });
});

describe('think — direct LLM path', () => {
  it('returns the normalized action from the model output', async () => {
    callLLMMock.mockResolvedValue('{"durationMs":700,"pose":{"Head":[10,0,0]},"say":"ok"}');
    const action = await think('look up', {}, CONFIGURED);
    expect(action).toEqual({ durationMs: 700, pose: { Head: [10, 0, 0] }, say: 'ok' });
    expect(callLLMMock).toHaveBeenCalledTimes(1);
    const [settingsArg, messagesArg, optsArg] = callLLMMock.mock.calls[0];
    expect(settingsArg).toBe(CONFIGURED);
    expect(messagesArg[0].role).toBe('system');
    expect(messagesArg[1].content).toContain('look up');
    expect(optsArg).toEqual({ timeoutMs: undefined, signal: undefined });
  });

  it('passes timeoutMs and signal through to callLLM', async () => {
    callLLMMock.mockResolvedValue('{"durationMs":500}');
    const ac = new AbortController();
    await think('x', {}, CONFIGURED, { timeoutMs: 123, signal: ac.signal });
    expect(callLLMMock.mock.calls[0][2]).toEqual({ timeoutMs: 123, signal: ac.signal });
  });

  it('uses opts.skills when provided (array)', async () => {
    callLLMMock.mockResolvedValue('{"durationMs":500}');
    const skills = [{
      name: 'special-wave', description: 'wave', category: 'gesture',
      disableModelInvocation: false, triggers: ['wave'], subskills: [], body: 'WAVE BODY',
    }];
    await think('wave', {}, CONFIGURED, { skills });
    const system = callLLMMock.mock.calls[0][1][0].content;
    expect(system).toContain('special-wave');
  });

  it('falls back to the registry catalog when opts.skills is not an array', async () => {
    setSkillCatalog([{
      name: 'registry-skill', description: 'wave', category: 'gesture',
      disableModelInvocation: false, triggers: ['wave'], subskills: [], body: 'B',
    }]);
    callLLMMock.mockResolvedValue('{"durationMs":500}');
    await think('wave', {}, CONFIGURED, { skills: 'not-an-array' });
    expect(callLLMMock.mock.calls[0][1][0].content).toContain('registry-skill');
  });

  it('falls back when the model output has no JSON action', async () => {
    callLLMMock.mockResolvedValue('I cannot help with that.');
    const action = await think('wave', {}, CONFIGURED);
    expect(action.say).toMatch(/brain offline/);
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('LLM call failed'));
    expect(warnSpy.mock.calls[0][0]).toContain('no JSON Action found');
  });

  it('falls back when callLLM rejects', async () => {
    callLLMMock.mockRejectedValue(new Error('HTTP 401'));
    const action = await think('sit', {}, CONFIGURED);
    expect(action.root).toEqual({ y: -0.45 });
    expect(warnSpy.mock.calls[0][0]).toContain('HTTP 401');
  });

  it('scrubs api-key-shaped strings from logged error messages', async () => {
    callLLMMock.mockRejectedValue(new Error('leaked sk-abcdefgh12345678 in error'));
    await think('wave', {}, CONFIGURED);
    expect(warnSpy.mock.calls[0][0]).toContain('sk-***');
    expect(warnSpy.mock.calls[0][0]).not.toContain('sk-abcdefgh12345678');
  });

  it('handles a thrown non-Error (message-less) value', async () => {
    callLLMMock.mockRejectedValue('string failure');
    const action = await think('wave', {}, CONFIGURED);
    expect(action.say).toMatch(/brain offline/);
    expect(warnSpy.mock.calls[0][0]).toContain('string failure');
  });

  it('handles a thrown null (uses "unknown")', async () => {
    callLLMMock.mockRejectedValue(null);
    await think('wave', {}, CONFIGURED);
    expect(warnSpy.mock.calls[0][0]).toContain('unknown');
  });

  it('truncates very long error messages to 200 chars in the log', async () => {
    callLLMMock.mockRejectedValue(new Error('e'.repeat(500)));
    await think('wave', {}, CONFIGURED);
    const logged = warnSpy.mock.calls[0][0];
    const msgPart = logged.match(/\((.*)\); using/s)[1];
    expect(msgPart.length).toBeLessThanOrEqual(200);
  });
});

describe('think — proxy path', () => {
  const PROXY = { ...CONFIGURED, useProxy: true };

  it('POSTs to the proxy and normalizes the returned action', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      async json() {
        return { action: { durationMs: 999, say: 'from server' } };
      },
    });
    const action = await think('wave', { posture: 'standing' }, PROXY, { fetchImpl, apiBase: 'http://api' });
    expect(action).toEqual({ durationMs: 999, say: 'from server' });
    expect(fetchImpl).toHaveBeenCalledWith('http://api/api/command', expect.objectContaining({ method: 'POST' }));
    const body = JSON.parse(fetchImpl.mock.calls[0][1].body);
    expect(body.text).toBe('wave');
    expect(body.state).toEqual({ posture: 'standing' });
    expect(body.settings.useProxy).toBe(false); // forced off to prevent recursion
    expect(body.settings.apiKey).toBe('sk-test');
  });

  it('defaults apiBase to the config API_BASE (empty string)', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      async json() {
        return { action: { durationMs: 300 } };
      },
    });
    await think('x', {}, PROXY, { fetchImpl });
    expect(fetchImpl.mock.calls[0][0]).toBe('/api/command');
  });

  it('uses global fetch when no fetchImpl is supplied', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      async json() {
        return { action: { durationMs: 250 } };
      },
    });
    vi.stubGlobal('fetch', fetchMock);
    const action = await think('x', {}, PROXY);
    expect(action.durationMs).toBe(250);
    expect(fetchMock).toHaveBeenCalled();
  });

  it('passes the abort signal to fetch', async () => {
    const ac = new AbortController();
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      async json() {
        return { action: { durationMs: 100 } };
      },
    });
    await think('x', {}, PROXY, { fetchImpl, signal: ac.signal });
    expect(fetchImpl.mock.calls[0][1].signal).toBe(ac.signal);
  });

  it('falls back on a non-OK HTTP status', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: false, status: 502, async json() { return {}; } });
    const action = await think('wave', {}, PROXY, { fetchImpl });
    expect(action.say).toMatch(/brain offline/);
    expect(warnSpy.mock.calls[0][0]).toContain('HTTP 502');
  });

  it.each([
    ['null payload', null],
    ['payload without action', {}],
    ['payload with null action', { action: null }],
  ])('falls back when the proxy returns %s', async (_l, payload) => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: true, async json() { return payload; } });
    const action = await think('wave', {}, PROXY, { fetchImpl });
    expect(action.say).toMatch(/brain offline/);
    expect(warnSpy.mock.calls[0][0]).toContain('proxy returned no action');
  });

  it('falls back when fetch itself rejects', async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new Error('ECONNREFUSED'));
    const action = await think('stand', {}, PROXY, { fetchImpl });
    expect(action.root).toEqual({ y: 0 });
    expect(warnSpy.mock.calls[0][0]).toContain('proxy call failed');
  });
});

describe('think — outer never-throw guard', () => {
  it('returns a fallback action when the pipeline throws synchronously', async () => {
    // opts with a poisoned getter: thinkDirect reads opts.skills BEFORE its try.
    const evilOpts = {};
    Object.defineProperty(evilOpts, 'skills', {
      get() {
        throw new Error('catastrophic sk-zzzzzzzzzzzz1234');
      },
    });
    const action = await think('wave', {}, CONFIGURED, evilOpts);
    expect(action.say).toMatch(/brain offline/);
    expect(warnSpy.mock.calls[0][0]).toContain('think() failed');
    expect(warnSpy.mock.calls[0][0]).toContain('sk-***');
  });

  it('normalizes whatever the fallback returns', async () => {
    const action = await think('do something weird', {}, {});
    expect(action.durationMs).toBeGreaterThanOrEqual(100);
    expect(action.pose).toBeTruthy();
  });
});

describe('re-exported fallback', () => {
  it('exposes the deterministic interpreter', () => {
    expect(typeof fallback).toBe('function');
    expect(fallback('wave', {}).sequence).toBeTruthy();
  });
});
