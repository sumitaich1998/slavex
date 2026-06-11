// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import request from 'supertest';

// Force the "no production build" branch deterministically: existsSync reports
// dist/index.html as missing no matter what is really on disk. Everything else
// passes through to the real fs.
vi.mock('node:fs', async (orig) => {
  const actual = await orig();
  return {
    ...actual,
    default: {
      ...(actual.default || actual),
      existsSync: (p) => (String(p).includes('dist') ? false : actual.existsSync(p)),
    },
    existsSync: (p) => (String(p).includes('dist') ? false : actual.existsSync(p)),
  };
});

// Keep the brain out of it (no skill-catalog disk scan in this suite).
vi.mock('../../server/brain.js', async (orig) => {
  const actual = await orig();
  return { ...actual, think: vi.fn(async () => ({ durationMs: 800 })) };
});

import { createApp, start } from '../../server/index.js';

let logSpy;
beforeEach(() => {
  logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
});
afterEach(() => {
  logSpy.mockRestore();
});

describe('server without a dist build', () => {
  it('mounts no static hosting: unknown GETs 404', async () => {
    const app = createApp();
    const res = await request(app).get('/anything');
    expect(res.status).toBe(404);
    const root = await request(app).get('/');
    expect(root.status).toBe(404);
  });

  it('still serves the API routes', async () => {
    const res = await request(createApp()).get('/api/health');
    expect(res.body).toEqual({ ok: true });
  });

  it('start(0) binds, answers over HTTP, and logs the dev hint', async () => {
    const server = start(0);
    await new Promise((resolve) => server.once('listening', resolve));
    try {
      const { port } = server.address();
      const res = await fetch(`http://127.0.0.1:${port}/api/health`);
      expect(await res.json()).toEqual({ ok: true });
      const lines = logSpy.mock.calls.map((c) => String(c[0]));
      expect(lines.some((l) => l.includes('API listening'))).toBe(true);
      expect(lines.some((l) => l.includes('health:'))).toBe(true);
      expect(lines.some((l) => l.includes('no dist build yet'))).toBe(true);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });
});
