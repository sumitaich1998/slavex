// =============================================================================
// test/helpers/fakes.js — small shared fixtures used across multiple suites.
// =============================================================================
import * as THREE from 'three';
import { vi } from 'vitest';

/**
 * A minimal canonical-character stand-in for the PoseEngine/manager interface.
 * `object3D` is a real THREE.Object3D (so position.set / quaternion.copy work).
 * setCanonicalRotation records every (name -> [x,y,z]) write; hasJoint is
 * configurable so partial-body bodies (no fingers, etc.) can be simulated.
 * @param {{has?: (name:string)=>boolean}} [opts]
 */
export function fakeCharacter(opts = {}) {
  const writes = new Map();
  const has = typeof opts.has === 'function' ? opts.has : () => true;
  return {
    object3D: new THREE.Object3D(),
    writes,
    setCanonicalRotation: vi.fn((name, euler) => {
      writes.set(name, Array.isArray(euler) ? euler.slice() : euler);
    }),
    hasJoint: vi.fn((name) => has(name)),
    update: vi.fn(),
  };
}

/** Build a fetch-style Response stub. */
export function makeResponse(body, { ok = true, status = 200, asText = false, throwJson = false } = {}) {
  return {
    ok,
    status,
    async json() {
      if (throwJson) throw new Error('bad json');
      return body;
    },
    async text() {
      return asText ? body : JSON.stringify(body);
    },
  };
}

/** Resolve after pending microtasks (and optional macrotask) settle. */
export async function flush(times = 3) {
  for (let i = 0; i < times; i++) await Promise.resolve();
}

/** Resolve after a real macrotask (lets setTimeout(…,0) callbacks run). */
export function tick(ms = 0) {
  return new Promise((r) => setTimeout(r, ms));
}
