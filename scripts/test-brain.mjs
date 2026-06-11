// Quick standalone check that server/brain.js -> think() works end to end via the
// shared slave-agent core. With a BYO-key configured (LLM_API_KEY/LLM_PROVIDER/…)
// it does a real LLM round-trip; with no key it returns the deterministic fallback.
// Optionally forward client-style settings as JSON in argv[3].
import { think } from '../server/brain.js';

const text = process.argv[2] || 'raise both arms above your head';
let settings;
try {
  settings = process.argv[3] ? JSON.parse(process.argv[3]) : undefined;
} catch {
  settings = undefined;
}
const state = {
  position: { x: 0, z: 0 },
  faceDeg: 0,
  posture: 'standing',
  locations: ['center', 'kitchen', 'couch', 'bed', 'window'],
};

const t0 = Date.now();
console.log(`[test-brain] command: "${text}"`);
const action = await think(text, state, settings);
const ms = Date.now() - t0;
console.log(`[test-brain] got Action in ${ms}ms:`);
console.log(JSON.stringify(action, null, 2));
