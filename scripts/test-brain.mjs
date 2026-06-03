// Quick standalone check that server/brain.js -> think() works end to end
// (real cursor-agent round-trip, with deterministic fallback on any failure).
import { think } from '../server/brain.js';

const text = process.argv[2] || 'raise both arms above your head';
const state = {
  position: { x: 0, z: 0 },
  faceDeg: 0,
  posture: 'standing',
  locations: ['center', 'kitchen', 'couch', 'bed', 'window'],
};

const t0 = Date.now();
console.log(`[test-brain] command: "${text}"`);
const action = await think(text, state);
const ms = Date.now() - t0;
console.log(`[test-brain] got Action in ${ms}ms:`);
console.log(JSON.stringify(action, null, 2));
