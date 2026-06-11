// =============================================================================
// SettingsScreen.guard.test.js — the _canDismiss defensive catch. The real
// settings module never throws (it degrades internally), so a mocked
// isConfigured models a hostile/embedded storage environment.
// =============================================================================
import { describe, it, expect, vi } from 'vitest';

vi.mock('../../src/agent/settings.js', async (orig) => {
  const actual = await orig();
  return {
    ...actual,
    isConfigured: () => {
      throw new Error('settings backend unavailable');
    },
  };
});

import { SettingsScreen } from '../../src/ui/SettingsScreen.js';

describe('_canDismiss under a throwing settings backend', () => {
  it('treats the screen as non-dismissable (first-run lock)', () => {
    const screen = new SettingsScreen();
    expect(screen._canDismiss()).toBe(false);
    screen.show();
    expect(document.querySelector('[data-close]').hidden).toBe(true);
    screen._dismiss(); // locked
    expect(screen.isOpen).toBe(true);
  });
});
