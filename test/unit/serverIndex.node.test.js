// @vitest-environment node
// =============================================================================
// server/index.js — routes, CORS, error containment, static hosting, start().
// brain.think is mocked; fs.existsSync is mocked so BOTH static-hosting branches
// are reachable regardless of whether a real dist/ build exists.
// =============================================================================
import { describe, it, expect, vi, beforeEach, afterEach, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import path from 'node:path';

const brainMock = vi.hoisted(() => ({
  think: vi.fn(async () => ({ durationMs: 800 })),
}));
const fsMock = vi.hoisted(() => ({
  existsSync: vi.fn(() => false),
}));
vi.mock('../../server/brain.js', () => brainMock);
vi.mock('node:fs', () => ({ ...fsMock, default: fsMock }));

import { createApp, summarize, DIST_DIR, PORT, start } from '../../server/index.js';

// dist/index.html must really exist for the static-branch tests (express.static
// and res.sendFile use the REAL fs — only index.js's existsSync checks are
// mocked). Create a minimal build if the repo has none, and clean it up after.
const realFs = await vi.importActual('node:fs');
const INDEX_HTML = path.join(DIST_DIR, 'index.html');
let createdDistIndex = false;

beforeAll(() => {
  if (!realFs.existsSync(INDEX_HTML)) {
    realFs.mkdirSync(DIST_DIR, { recursive: true });
    realFs.writeFileSync(INDEX_HTML, '<!doctype html><html><body>slavex test build</body></html>');
    createdDistIndex = true;
  }
});
afterAll(() => {
  if (createdDistIndex) realFs.rmSync(INDEX_HTML, { force: true });
});

let logSpy;
let errorSpy;
beforeEach(() => {
  brainMock.think.mockClear();
  brainMock.think.mockResolvedValue({ durationMs: 800 });
  fsMock.existsSync.mockReset();
  fsMock.existsSync.mockReturnValue(false);
  logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
  errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  logSpy.mockRestore();
  errorSpy.mockRestore();
});

describe('summarize — one-line action descriptions', () => {
  it.each([
    ['null action', null, 'null'],
    ['undefined action', undefined, 'null'],
    ['moveTo with a named target', { moveTo: { target: 'sofa' } }, 'moveTo:sofa'],
    ['moveTo with coordinates', { moveTo: { x: 1.5, z: -2 } }, 'moveTo:1.5,-2'],
    ['moveTo with empty target falls back to coords', { moveTo: { target: '', x: 0, z: 0 } }, 'moveTo:0,0'],
    ['sequence with frame count', { sequence: { frames: [{}, {}, {}] } }, 'sequence:3f'],
    ['pose with joint count', { pose: { Head: [0, 0, 0], Hips: [0, 0, 0] } }, 'pose:2j'],
    ['root-only action', { root: { y: 0 } }, 'root'],
    ['empty object', {}, 'noop'],
    ['say-only action', { say: 'hi', durationMs: 500 }, 'noop'],
  ])('summarize(%s) -> %s', (_label, action, expected) => {
    expect(summarize(action)).toBe(expected);
  });

  it('prefers moveTo over sequence/pose/root when several fields exist', () => {
    expect(
      summarize({ moveTo: { target: 'desk' }, sequence: { frames: [{}] }, pose: { Head: [0, 0, 0] }, root: {} })
    ).toBe('moveTo:desk');
    expect(summarize({ sequence: { frames: [{}] }, pose: { Head: [0, 0, 0] }, root: {} })).toBe('sequence:1f');
    expect(summarize({ pose: { Head: [0, 0, 0] }, root: {} })).toBe('pose:1j');
  });
});

describe('module constants', () => {
  it('DIST_DIR points at the repo dist folder', () => {
    expect(DIST_DIR.endsWith(`${path.sep}dist`)).toBe(true);
  });

  it('PORT defaults to 8787 without env override', async () => {
    const saved = process.env.PORT;
    delete process.env.PORT;
    vi.resetModules();
    const mod = await import('../../server/index.js');
    expect(mod.PORT).toBe(8787);
    if (saved === undefined) delete process.env.PORT;
    else process.env.PORT = saved;
  });

  it('PORT honours the PORT env variable', async () => {
    const saved = process.env.PORT;
    process.env.PORT = '5555';
    vi.resetModules();
    const mod = await import('../../server/index.js');
    expect(mod.PORT).toBe('5555');
    if (saved === undefined) delete process.env.PORT;
    else process.env.PORT = saved;
  });
});

describe('API routes', () => {
  it('GET /api/health returns { ok: true } with permissive CORS headers', async () => {
    const res = await request(createApp()).get('/api/health').expect(200);
    expect(res.body).toEqual({ ok: true });
    expect(res.headers['access-control-allow-origin']).toBe('*');
    expect(res.headers['access-control-allow-methods']).toBe('GET, POST, OPTIONS');
    expect(res.headers['access-control-allow-headers']).toBe('Content-Type');
  });

  it('OPTIONS preflight short-circuits with 204', async () => {
    const res = await request(createApp()).options('/api/command').expect(204);
    expect(res.headers['access-control-allow-origin']).toBe('*');
    expect(res.text).toBeFalsy();
  });

  it('POST /api/command forwards text/state/settings to the brain', async () => {
    brainMock.think.mockResolvedValue({ durationMs: 1200, say: 'ok' });
    const state = { locations: ['sofa'] };
    const settings = { provider: 'groq', apiKey: 'k', model: 'm' };
    const res = await request(createApp())
      .post('/api/command')
      .send({ text: 'sit down', state, settings })
      .expect(200);
    expect(res.body).toEqual({ action: { durationMs: 1200, say: 'ok' } });
    expect(brainMock.think).toHaveBeenCalledWith('sit down', state, settings);
  });

  it('POST /api/command defaults missing fields (empty JSON body)', async () => {
    await request(createApp()).post('/api/command').send({}).expect(200);
    expect(brainMock.think).toHaveBeenCalledWith('', {}, undefined);
  });

  it('POST /api/command tolerates a body-less request', async () => {
    await request(createApp()).post('/api/command').expect(200);
    expect(brainMock.think).toHaveBeenCalledWith('', {}, undefined);
  });

  it('falsy-but-present text/state fall back to ""/{}', async () => {
    await request(createApp()).post('/api/command').send({ text: '', state: null }).expect(200);
    expect(brainMock.think).toHaveBeenCalledWith('', {}, undefined);
  });

  it('answers a safe error action when the brain unexpectedly throws', async () => {
    brainMock.think.mockRejectedValue(new Error('boom'));
    const res = await request(createApp()).post('/api/command').send({ text: 'x' }).expect(200);
    expect(res.body).toEqual({ action: { durationMs: 800, say: '(error)' } });
    expect(errorSpy).toHaveBeenCalledWith('[command] unexpected error:', expect.any(Error));
  });

  it('logs a one-line summary with the command truncated to 60 chars', async () => {
    brainMock.think.mockResolvedValue({ moveTo: { target: 'sofa' } });
    const long = 'a'.repeat(80);
    await request(createApp()).post('/api/command').send({ text: long }).expect(200);
    const line = logSpy.mock.calls.map((c) => c[0]).find((s) => String(s).startsWith('[command]'));
    expect(line).toContain(`"${'a'.repeat(60)}"`);
    expect(line).not.toContain('a'.repeat(61));
    expect(line).toContain('-> moveTo:sofa');
    expect(line).toMatch(/\(\d+ms\)$/);
  });

  it('rejects malformed JSON bodies with 400', async () => {
    await request(createApp())
      .post('/api/command')
      .set('Content-Type', 'application/json')
      .send('{"text": "unterminated')
      .expect(400);
    expect(brainMock.think).not.toHaveBeenCalled();
  });

  it('rejects bodies over the 1mb JSON limit with 413', async () => {
    const huge = 'x'.repeat(1024 * 1024 + 64);
    await request(createApp())
      .post('/api/command')
      .send({ text: huge })
      .expect(413);
    expect(brainMock.think).not.toHaveBeenCalled();
  });
});

describe('static hosting branches', () => {
  it('without a dist build: no static hosting, unknown routes 404', async () => {
    fsMock.existsSync.mockReturnValue(false);
    const app = createApp();
    await request(app).get('/').expect(404);
    await request(app).get('/deep/link').expect(404);
    await request(app).get('/api/health').expect(200);
  });

  it('with a dist build: serves index.html at /', async () => {
    fsMock.existsSync.mockReturnValue(true);
    const res = await request(createApp()).get('/').expect(200);
    expect(res.headers['content-type']).toMatch(/text\/html/);
  });

  it('with a dist build: SPA fallback serves index.html for deep GET links', async () => {
    fsMock.existsSync.mockReturnValue(true);
    const res = await request(createApp()).get('/some/client/route').expect(200);
    expect(res.headers['content-type']).toMatch(/text\/html/);
    expect(res.text).toBe(realFs.readFileSync(INDEX_HTML, 'utf8'));
  });

  it('with a dist build: /api/* never falls through to the SPA fallback', async () => {
    fsMock.existsSync.mockReturnValue(true);
    await request(createApp()).get('/api/nope').expect(404);
  });

  it('with a dist build: non-GET requests skip the SPA fallback', async () => {
    fsMock.existsSync.mockReturnValue(true);
    await request(createApp()).post('/not-an-api-route').expect(404);
  });
});

describe('start()', () => {
  it('listens, logs the banner, and hints when no build exists', async () => {
    fsMock.existsSync.mockReturnValue(false);
    const server = start(0);
    await new Promise((resolve) => server.on('listening', resolve));
    const lines = logSpy.mock.calls.map((c) => c[0]);
    // The banner echoes the port argument it was started with (0 here).
    expect(lines).toContain('[slavex] API listening on http://localhost:0');
    expect(lines).toContain('[slavex] health: http://localhost:0/api/health');
    expect(lines.some((l) => String(l).includes('no dist build yet'))).toBe(true);
    await new Promise((resolve) => server.close(resolve));
  });

  it('skips the dev hint when a build exists', async () => {
    fsMock.existsSync.mockReturnValue(true);
    const server = start(0);
    await new Promise((resolve) => server.on('listening', resolve));
    const lines = logSpy.mock.calls.map((c) => c[0]);
    expect(lines.some((l) => String(l).includes('no dist build yet'))).toBe(false);
    await new Promise((resolve) => server.close(resolve));
  });

  it('defaults its port argument to PORT', async () => {
    const saved = process.env.PORT;
    process.env.PORT = '0'; // ephemeral port so the default-arg path binds safely
    vi.resetModules();
    const mod = await import('../../server/index.js');
    fsMock.existsSync.mockReturnValue(true);
    const server = mod.start();
    await new Promise((resolve) => server.on('listening', resolve));
    expect(server.address().port).toBeGreaterThan(0);
    await new Promise((resolve) => server.close(resolve));
    if (saved === undefined) delete process.env.PORT;
    else process.env.PORT = saved;
  });

  it('serves the API over a real socket end-to-end', async () => {
    fsMock.existsSync.mockReturnValue(false);
    const server = start(0);
    await new Promise((resolve) => server.on('listening', resolve));
    const res = await fetch(`http://127.0.0.1:${server.address().port}/api/health`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    await new Promise((resolve) => server.close(resolve));
  });
});
