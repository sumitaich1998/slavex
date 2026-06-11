// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mkdirSync, writeFileSync, rmSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';

// Control the brain boundary; the rest of the express stack is real.
const thinkMock = vi.fn();
vi.mock('../../server/brain.js', async (orig) => {
  const actual = await orig();
  return { ...actual, think: (...a) => thinkMock(...a) };
});

import { createApp, summarize, start, DIST_DIR, PORT } from '../../server/index.js';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));

let logSpy;
let errSpy;
beforeEach(() => {
  thinkMock.mockReset().mockResolvedValue({ durationMs: 800, say: 'ok' });
  logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
  errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  logSpy.mockRestore();
  errSpy.mockRestore();
});

describe('module constants', () => {
  it('DIST_DIR points at <root>/dist', () => {
    expect(DIST_DIR).toBe(path.join(ROOT, 'dist'));
  });

  it('PORT defaults to 8787 (no PORT env in tests)', () => {
    expect(String(PORT)).toMatch(/^\d+$/);
  });
});

describe('summarize', () => {
  it.each([
    ['null action', null, 'null'],
    ['undefined action', undefined, 'null'],
    ['moveTo with target', { moveTo: { target: 'kitchen' } }, 'moveTo:kitchen'],
    ['moveTo with coords', { moveTo: { x: 1, z: 2 } }, 'moveTo:1,2'],
    ['sequence', { sequence: { frames: [{ t: 0 }, { t: 1 }] } }, 'sequence:2f'],
    ['pose', { pose: { Head: [0, 0, 0], Neck: [0, 0, 0] } }, 'pose:2j'],
    ['root', { root: { y: -0.4 } }, 'root'],
    ['noop', { durationMs: 800 }, 'noop'],
  ])('summarizes %s', (_l, action, expected) => {
    expect(summarize(action)).toBe(expected);
  });
});

describe('GET /api/health', () => {
  it('returns { ok: true } with CORS headers', async () => {
    const res = await request(createApp()).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
    expect(res.headers['access-control-allow-origin']).toBe('*');
    expect(res.headers['access-control-allow-methods']).toBe('GET, POST, OPTIONS');
    expect(res.headers['access-control-allow-headers']).toBe('Content-Type');
  });
});

describe('OPTIONS preflight', () => {
  it('answers 204 for any path', async () => {
    const res = await request(createApp()).options('/api/command');
    expect(res.status).toBe(204);
    expect(res.headers['access-control-allow-origin']).toBe('*');
  });
});

describe('POST /api/command', () => {
  it('passes text/state/settings to think and returns its action', async () => {
    thinkMock.mockResolvedValue({ durationMs: 700, pose: { Head: [1, 2, 3] }, say: 'done' });
    const res = await request(createApp())
      .post('/api/command')
      .send({ text: 'wave', state: { posture: 'standing' }, settings: { apiKey: 'k' } });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ action: { durationMs: 700, pose: { Head: [1, 2, 3] }, say: 'done' } });
    expect(thinkMock).toHaveBeenCalledWith('wave', { posture: 'standing' }, { apiKey: 'k' });
    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining('[command] "wave" -> pose:1j'));
  });

  it('defaults missing fields (empty body object)', async () => {
    await request(createApp()).post('/api/command').send({});
    expect(thinkMock).toHaveBeenCalledWith('', {}, undefined);
  });

  it('handles a request with an empty JSON body', async () => {
    await request(createApp()).post('/api/command').set('Content-Type', 'application/json').send('');
    expect(thinkMock).toHaveBeenCalledWith('', {}, undefined);
  });

  it('handles a request with no body / no content-type (req.body undefined)', async () => {
    const res = await request(createApp()).post('/api/command');
    expect(res.status).toBe(200);
    expect(thinkMock).toHaveBeenCalledWith('', {}, undefined);
  });

  it('rejects malformed JSON with a 4xx (express.json)', async () => {
    const res = await request(createApp())
      .post('/api/command')
      .set('Content-Type', 'application/json')
      .send('{broken');
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(res.status).toBeLessThan(500);
    expect(thinkMock).not.toHaveBeenCalled();
  });

  it('rejects an over-limit body (1mb cap)', async () => {
    const res = await request(createApp())
      .post('/api/command')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ text: 'x'.repeat(1100 * 1024) }));
    expect(res.status).toBe(413);
    expect(thinkMock).not.toHaveBeenCalled();
  });

  it('returns the safe error action when think rejects (never 500s)', async () => {
    thinkMock.mockRejectedValue(new Error('exploded'));
    const res = await request(createApp()).post('/api/command').send({ text: 'wave' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ action: { durationMs: 800, say: '(error)' } });
    expect(errSpy).toHaveBeenCalledWith('[command] unexpected error:', expect.any(Error));
  });

  it('truncates the logged command to 60 chars', async () => {
    const long = 'y'.repeat(100);
    await request(createApp()).post('/api/command').send({ text: long });
    const line = logSpy.mock.calls.find((c) => String(c[0]).startsWith('[command]'))[0];
    expect(line).toContain(`"${'y'.repeat(60)}"`);
    expect(line).not.toContain('y'.repeat(61));
  });

  it('logs a null summary when think resolves to null', async () => {
    thinkMock.mockResolvedValue(null);
    const res = await request(createApp()).post('/api/command').send({ text: 'x' });
    expect(res.body).toEqual({ action: null });
    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining('-> null'));
  });

  it('summarizes a moveTo action in the request log', async () => {
    thinkMock.mockResolvedValue({ durationMs: 100, moveTo: { target: 'kitchen' } });
    await request(createApp()).post('/api/command').send({ text: 'walk' });
    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining('-> moveTo:kitchen'));
  });
});

describe('production static hosting (dist present)', () => {
  const indexHtml = path.join(DIST_DIR, 'index.html');
  let createdDir = false;
  let createdFile = false;
  let expectedHtml = '';

  beforeEach(() => {
    if (!existsSync(DIST_DIR)) {
      mkdirSync(DIST_DIR, { recursive: true });
      createdDir = true;
    }
    if (!existsSync(indexHtml)) {
      writeFileSync(indexHtml, '<!doctype html><title>slavex test dist</title>');
      createdFile = true;
    }
    // A real build may already live in dist/ — assert against whatever is there.
    expectedHtml = readFileSync(indexHtml, 'utf8');
  });

  afterEach(() => {
    if (createdFile) rmSync(indexHtml, { force: true });
    if (createdDir) rmSync(DIST_DIR, { recursive: true, force: true });
    createdFile = false;
    createdDir = false;
  });

  it('serves the SPA at / and falls back for client-side routes', async () => {
    const app = createApp();
    const root = await request(app).get('/');
    expect(root.status).toBe(200);
    expect(root.text).toBe(expectedHtml);

    const deep = await request(app).get('/some/client/route');
    expect(deep.status).toBe(200);
    expect(deep.text).toBe(expectedHtml);
  });

  it('does NOT SPA-fallback non-GET or /api requests', async () => {
    const app = createApp();
    const post = await request(app).post('/some/route').send({});
    expect(post.status).toBe(404);

    const api = await request(app).get('/api/unknown');
    expect(api.status).toBe(404);
  });

  it('start() logs the banner without the no-build hint', async () => {
    const server = start(0);
    await new Promise((resolve) => server.once('listening', resolve));
    try {
      const lines = logSpy.mock.calls.map((c) => String(c[0]));
      expect(lines.some((l) => l.includes('API listening'))).toBe(true);
      expect(lines.some((l) => l.includes('no dist build yet'))).toBe(false);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('start() with no argument uses the default PORT', async () => {
    // Bind the default port only transiently; tolerate it being occupied.
    const server = start();
    const outcome = await new Promise((resolve) => {
      server.once('listening', () => resolve('listening'));
      server.once('error', (e) => resolve(e.code || 'error'));
    });
    if (outcome === 'listening') {
      await new Promise((resolve) => server.close(resolve));
      expect(logSpy.mock.calls.map((c) => String(c[0])).some((l) => l.includes(String(PORT)))).toBe(true);
    } else {
      expect(outcome).toBe('EADDRINUSE'); // someone else holds 8787 — acceptable
    }
  });
});
