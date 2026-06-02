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
// The server enforces its own 30s brain timeout; this is a slightly larger
// client-side guard so the server's fallback has time to return.
export const COMMAND_TIMEOUT_MS = 35000;
