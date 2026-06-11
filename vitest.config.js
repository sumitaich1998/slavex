import { defineConfig } from 'vitest/config';

// =============================================================================
// vitest.config.js — test runner + coverage configuration for the slavex suite.
// =============================================================================
// ESM-native (the repo is "type":"module"); jsdom by default so DOM-dependent
// modules (Hud, SettingsScreen, materials, Panel3D, …) run unchanged. Node-only
// suites opt out with a `// @vitest-environment node` docblock at the top of the
// file (server/, scripts/, pure-logic suites).
//
// Coverage is enforced at 100% (statements/branches/functions/lines) across EVERY
// JS source file under server/ and src/, plus scripts/build-skills.js.
// =============================================================================

export default defineConfig({
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./test/setup.js'],
    include: ['test/**/*.test.{js,mjs}'],
    // Keep each test file isolated (fresh module registry) so module-level state
    // (skill catalog registry, Apartment `surfaces` export, etc.) never leaks.
    isolate: true,
    clearMocks: true,
    restoreMocks: true,
    testTimeout: 20000,
    hookTimeout: 20000,
    coverage: {
      provider: 'v8',
      all: true,
      reporter: ['text', 'text-summary', 'json-summary', 'html'],
      reportsDirectory: './coverage',
      include: ['server/**/*.js', 'src/**/*.js', 'scripts/build-skills.js'],
      exclude: [
        'scripts/test-brain.mjs',
        'scripts/e2e.mjs',
        '**/*.config.js',
        'test/**',
      ],
      thresholds: {
        statements: 100,
        branches: 100,
        functions: 100,
        lines: 100,
      },
    },
  },
});
