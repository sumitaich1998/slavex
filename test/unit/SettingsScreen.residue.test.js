// =============================================================================
// SettingsScreen — residue probes that need a mocked settings module:
//   * _canDismiss must answer false (not throw) when settings access explodes
//   * _setModelValue must tolerate a (mis)registered preset with NO models list
// Kept separate from SettingsScreen.test.js, which uses the real settings module.
// =============================================================================
import { describe, it, expect, vi, afterEach } from 'vitest';

const settingsMock = vi.hoisted(() => ({ throwOnLoad: false }));
vi.mock('../../src/agent/settings.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    loadSettings: (...args) => {
      if (settingsMock.throwOnLoad) throw new Error('storage exploded');
      return actual.loadSettings(...args);
    },
  };
});

import { SettingsScreen } from '../../src/ui/SettingsScreen.js';
import { PROVIDERS } from '../../src/agent/providers.js';

afterEach(() => {
  settingsMock.throwOnLoad = false;
  delete PROVIDERS.__ghost;
});

describe('SettingsScreen residue probes', () => {
  it('_canDismiss returns false when loading settings throws', () => {
    const screen = new SettingsScreen();
    settingsMock.throwOnLoad = true;
    expect(screen._canDismiss()).toBe(false);
    screen._dismiss(); // must not throw, must not hide via the throwing path
  });

  it('_setModelValue tolerates a registered preset with no models array', () => {
    // Register the malformed preset only AFTER construction (listProviders, used
    // by the constructor, legitimately requires models[] on every preset).
    const screen = new SettingsScreen();
    screen.show();
    PROVIDERS.__ghost = {
      id: '__ghost',
      label: 'Ghost',
      baseURL: 'http://localhost:9',
      kind: 'openai',
      requiresKey: false,
      defaultModel: '',
      // no `models` at all -> every (preset.models || []) fallback is exercised
    };
    const opt = document.createElement('option');
    opt.value = '__ghost';
    screen._providerSel.appendChild(opt);
    screen._providerSel.value = '__ghost';

    screen._setModelValue('my-model'); // not in (missing) list -> Other… path
    expect(screen._modelSel.value).toBe('__other__');
    expect(screen._modelOther.value).toBe('my-model');

    screen._setModelValue(''); // empty + no models -> empty Other… path
    expect(screen._modelSel.value).toBe('__other__');
    expect(screen._modelOther.value).toBe('');
    screen.hide();
  });
});
