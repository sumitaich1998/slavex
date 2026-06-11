// =============================================================================
// server/index.js  —  express API + (in production) static host for the SPA.
// =============================================================================
//   GET  /api/health   -> { ok: true }
//   POST /api/command  -> { text, state, settings } => { action }
// `/api/command` runs the shared slave-agent core server-side (server/brain.js):
// a thin PROXY so PC clients can keep their key off the browser / dodge CORS. The
// proprietary cursor-agent dependency has been removed entirely (no spawn).
// In production it also serves the built ./dist and falls back to index.html.
// Dev: the Vite dev server (:5173) proxies /api here (see vite.config.js).
// =============================================================================

import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { think } from './brain.js';

const PROJECT_ROOT = fileURLToPath(new URL('..', import.meta.url));
export const DIST_DIR = path.join(PROJECT_ROOT, 'dist');
export const PORT = process.env.PORT || 8787;

/** Compact one-line description of an Action for the request log. */
export function summarize(a) {
  if (!a) return 'null';
  if (a.moveTo) return `moveTo:${a.moveTo.target || `${a.moveTo.x},${a.moveTo.z}`}`;
  if (a.sequence) return `sequence:${a.sequence.frames.length}f`;
  if (a.pose) return `pose:${Object.keys(a.pose).length}j`;
  if (a.root) return 'root';
  return 'noop';
}

/**
 * Build the Express app: JSON body parsing, permissive dev CORS, the two API
 * routes, and (in production, when a build exists) static hosting + SPA fallback.
 * Factored out so tests can mount it with supertest without binding a port.
 * @returns {import('express').Express}
 */
export function createApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Permissive CORS for local dev (lets :5173 call :8787 directly if not proxied).
  app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/command', async (req, res) => {
    const { text, state, settings } = req.body || {};
    const t0 = Date.now();
    let action;
    try {
      // settings is the client's BYO-key config (provider/model/apiKey/baseURL).
      // brain.js merges it over the server's env config and forces useProxy off.
      action = await think(text || '', state || {}, settings);
    } catch (err) {
      // think() shouldn't throw, but never let the request hang/500 silently.
      console.error('[command] unexpected error:', err);
      action = { durationMs: 800, say: '(error)' };
    }
    const ms = Date.now() - t0;
    console.log(`[command] "${String(text || '').slice(0, 60)}" -> ${summarize(action)} (${ms}ms)`);
    res.json({ action });
  });

  // Production static hosting (only if a build exists).
  if (fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
    app.use(express.static(DIST_DIR));
    // SPA fallback for non-API GET requests (express 5 friendly — no '*' route).
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  return app;
}

/**
 * Build the app and start listening. Returns the http.Server so callers (and
 * tests) can close it. Logs the listen banner + a dev hint when no build exists.
 * @param {number} [port]
 * @returns {import('http').Server}
 */
export function start(port = PORT) {
  const app = createApp();
  return app.listen(port, () => {
    console.log(`[slavex] API listening on http://localhost:${port}`);
    console.log(`[slavex] health: http://localhost:${port}/api/health`);
    if (!fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
      console.log('[slavex] (no dist build yet — run "npm run dev" and open http://localhost:5173)');
    }
  });
}

// Auto-start ONLY when run directly (node server/index.js), never on import. This
// is the production bootstrap seam: it can't run under in-process tests (argv[1]
// is the test runner, not this file), so it's the one narrowly-scoped ignore here.
/* v8 ignore start */
function invokedDirectly() {
  try {
    return !!process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
  } catch {
    return false;
  }
}
if (invokedDirectly()) start();
/* v8 ignore stop */
