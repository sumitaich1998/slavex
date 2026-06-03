// Shared client/runtime constants.
//
// API_BASE is intentionally '' so that fetch(`${API_BASE}/api/...`) hits the
// same origin. In dev that origin is the Vite dev server (:5173), which proxies
// /api -> http://localhost:8787 (see vite.config.js). In production the express
// server serves the built dist AND the API on the same origin (:8787).
export const API_BASE = '';

// Default backend port (express). Kept here so other modules can reference it.
export const API_PORT = 8787;

// Network timeout (ms) the client waits for /api/command before giving up.
// The brain runs a heavy reasoning model (Opus 4.8 Max Thinking) and a single
// command can legitimately take a minute or more. This client-side guard is
// intentionally generous so we never abort a request that is still thinking;
// the server returns its own fallback long before this fires in practice.
export const COMMAND_TIMEOUT_MS = 120000;
