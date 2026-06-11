// @vitest-environment node
import { describe, it, expect } from 'vitest';
import * as config from '../../src/config.js';

describe('config.js', () => {
  it('exports API_BASE as an empty string (same-origin)', () => {
    expect(config.API_BASE).toBe('');
  });

  it('exports the express API_PORT', () => {
    expect(config.API_PORT).toBe(8787);
  });

  it('exports a generous COMMAND_TIMEOUT_MS', () => {
    expect(config.COMMAND_TIMEOUT_MS).toBe(120000);
    expect(typeof config.COMMAND_TIMEOUT_MS).toBe('number');
  });

  it('exposes exactly the documented named exports', () => {
    expect(Object.keys(config).sort()).toEqual(['API_BASE', 'API_PORT', 'COMMAND_TIMEOUT_MS']);
  });
});
