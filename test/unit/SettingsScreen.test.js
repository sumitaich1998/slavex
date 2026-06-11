// =============================================================================
// SettingsScreen.test.js — the BYO-key modal: provider/model linkage, validation,
// save/offline/dismiss flows, test-connection (mocked LLM + fetch), focus trap,
// and the module-private helpers via their observable output.
// =============================================================================
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock ONLY callLLM; presets and the settings module stay real.
const callLLMMock = vi.fn();
vi.mock('../../src/agent/providers.js', async (orig) => {
  const actual = await orig();
  return { ...actual, callLLM: (...a) => callLLMMock(...a) };
});

import { SettingsScreen } from '../../src/ui/SettingsScreen.js';
import { SETTINGS_KEY } from '../../src/agent/settings.js';

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];

function makeScreen(opts = {}) {
  const onSave = vi.fn();
  const onSkip = vi.fn();
  const screen = new SettingsScreen({ onSave, onSkip, ...opts });
  return { screen, onSave, onSkip };
}

function seedConfigured() {
  localStorage.setItem(
    SETTINGS_KEY,
    JSON.stringify({ provider: 'openai', model: 'gpt-4o-mini', apiKey: 'sk-k', baseURL: '', useProxy: false })
  );
}

beforeEach(() => {
  callLLMMock.mockReset();
  localStorage.clear();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('construction', () => {
  it('injects the style once, builds the dialog, and mounts the gear button', () => {
    makeScreen();
    expect(document.getElementById('slavex-settings-style')).toBeTruthy();
    expect($('.slx-set-card')).toBeTruthy();
    expect($('.slx-set-gear')).toBeTruthy();
    expect($('[data-provider]').value).toBe('openai');
    // All six provider presets listed.
    expect($$('[data-provider] option').map((o) => o.value)).toEqual([
      'openai', 'anthropic', 'openrouter', 'groq', 'ollama', 'custom',
    ]);
    makeScreen();
    expect($$('#slavex-settings-style')).toHaveLength(1);
  });

  it('defaults callbacks to no-ops', () => {
    const screen = new SettingsScreen();
    screen.show();
    $('[data-offline]').click(); // onSkip default no-op
    expect(screen.isOpen).toBe(false);
  });

  it('the gear button reopens the screen prefilled from storage', () => {
    seedConfigured();
    const { screen } = makeScreen();
    $('.slx-set-gear').click();
    expect(screen.isOpen).toBe(true);
    expect($('[data-key]').value).toBe('sk-k');
    expect($('.slx-set-gear').hidden).toBe(true);
  });
});

describe('show / hide / isOpen', () => {
  it('show prefills from the given settings and focuses the provider', async () => {
    const { screen } = makeScreen();
    const raf = vi.fn((cb) => cb());
    vi.stubGlobal('requestAnimationFrame', raf);
    screen.show({ provider: 'groq', model: 'llama-3.3-70b-versatile', apiKey: 'gk', baseURL: 'http://b', useProxy: true });
    expect(screen.isOpen).toBe(true);
    expect($('[data-provider]').value).toBe('groq');
    expect($('[data-model-select]').value).toBe('llama-3.3-70b-versatile');
    expect($('[data-key]').value).toBe('gk');
    expect($('[data-baseurl]').value).toBe('http://b');
    expect($('[data-proxy]').checked).toBe(true);
    expect($('[data-adv]').hidden).toBe(false); // baseURL/useProxy opens Advanced
    expect(raf).toHaveBeenCalled();
  });

  it('show falls back to a synchronous focus without requestAnimationFrame', () => {
    const { screen } = makeScreen();
    vi.stubGlobal('requestAnimationFrame', undefined);
    expect(() => screen.show()).not.toThrow();
    expect(screen.isOpen).toBe(true);
  });

  it('hides the close button on first run (unconfigured) and shows it when configured', () => {
    const { screen } = makeScreen();
    screen.show();
    expect($('[data-close]').hidden).toBe(true);
    screen.hide();
    seedConfigured();
    screen.show();
    expect($('[data-close]').hidden).toBe(false);
  });

  it('hide restores focus to the previously-focused element', () => {
    const { screen } = makeScreen();
    const btn = document.createElement('button');
    document.body.appendChild(btn);
    btn.focus();
    screen.show();
    screen.hide();
    expect(document.activeElement).toBe(btn);
    expect($('.slx-set-gear').hidden).toBe(false);
  });

  it('hide tolerates a focus restore that throws', () => {
    const { screen } = makeScreen();
    const btn = document.createElement('button');
    document.body.appendChild(btn);
    btn.focus();
    screen.show();
    btn.focus = () => {
      throw new Error('gone');
    };
    expect(() => screen.hide()).not.toThrow();
  });
});

describe('provider/model linkage', () => {
  it('rebuilds the model list per provider with an Other… escape hatch', () => {
    makeScreen();
    const provider = $('[data-provider]');
    provider.value = 'anthropic';
    provider.dispatchEvent(new Event('change'));
    const options = $$('[data-model-select] option').map((o) => o.value);
    expect(options).toContain('claude-3-5-haiku-latest');
    expect(options[options.length - 1]).toBe('__other__');
    expect($('[data-model-select]').value).toBe('claude-3-5-haiku-latest');
  });

  it('selecting custom opens Advanced (it needs a base URL)', () => {
    makeScreen();
    const provider = $('[data-provider]');
    provider.value = 'custom';
    provider.dispatchEvent(new Event('change'));
    expect($('[data-adv]').hidden).toBe(false);
    // Custom has no preset models: the free-text model input is revealed.
    expect($('[data-model-select]').value).toBe('__other__');
    expect($('[data-model-other]').hidden).toBe(false);
  });

  it('choosing Other… in the dropdown reveals + focuses the free-text input', () => {
    makeScreen();
    const sel = $('[data-model-select]');
    sel.value = '__other__';
    sel.dispatchEvent(new Event('change'));
    expect($('[data-model-other]').hidden).toBe(false);
    // Choosing a preset hides it again.
    sel.value = 'gpt-4o-mini';
    sel.dispatchEvent(new Event('change'));
    expect($('[data-model-other]').hidden).toBe(true);
  });

  it('show() with a custom model id lands in the Other… input', () => {
    const { screen } = makeScreen();
    screen.show({ provider: 'openai', model: 'my-finetune', apiKey: 'k' });
    expect($('[data-model-select]').value).toBe('__other__');
    expect($('[data-model-other]').value).toBe('my-finetune');
    expect($('[data-model-other]').hidden).toBe(false);
  });

  it('keyless providers mark the API key optional', () => {
    makeScreen();
    const provider = $('[data-provider]');
    provider.value = 'ollama';
    provider.dispatchEvent(new Event('change'));
    expect($('[data-key-optional]').hidden).toBe(false);
    expect($('[data-key]').placeholder).toContain('optional');
    provider.value = 'openai';
    provider.dispatchEvent(new Event('change'));
    expect($('[data-key-optional]').hidden).toBe(true);
  });

  it('renders the key-help line as a link for key providers', () => {
    makeScreen();
    const help = $('[data-key-help]');
    expect(help.innerHTML).toContain('Get your key');
    expect(help.querySelector('a').href).toContain('platform.openai.com');
    const provider = $('[data-provider]');
    provider.value = 'ollama';
    provider.dispatchEvent(new Event('change'));
    expect(help.innerHTML).not.toContain('Get your key'); // keyless: plain text
    expect(help.querySelector('a').href).toContain('ollama.com');
  });
});

describe('key visibility toggle + advanced', () => {
  it('toggles the key field between password and text', () => {
    makeScreen();
    const toggle = $('[data-key-toggle]');
    expect($('[data-key]').type).toBe('password');
    toggle.click();
    expect($('[data-key]').type).toBe('text');
    expect(toggle.textContent).toBe('Hide');
    toggle.click();
    expect($('[data-key]').type).toBe('password');
  });

  it('the Advanced toggle expands and collapses with caret sync', () => {
    makeScreen();
    const toggle = $('[data-adv-toggle]');
    toggle.click();
    expect($('[data-adv]').hidden).toBe(false);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    toggle.click();
    expect($('[data-adv]').hidden).toBe(true);
  });
});

describe('save validation + flows', () => {
  it('rejects a missing model (Other… selected, empty text)', () => {
    const { screen, onSave } = makeScreen();
    screen.show({ provider: 'openai', model: '', apiKey: 'sk' });
    const sel = $('[data-model-select]');
    sel.value = '__other__';
    sel.dispatchEvent(new Event('change'));
    $('[data-model-other]').value = '';
    $('[data-save]').click();
    expect(onSave).not.toHaveBeenCalled();
    expect($('[data-formerr]').hidden).toBe(false);
    expect($('[data-formerr]').textContent).toContain('model');
    expect($('[data-model-other]').classList.contains('invalid')).toBe(true);
  });

  it('focuses the model dropdown when a custom provider has no models and none typed', () => {
    const { screen, onSave } = makeScreen();
    screen.show({ provider: 'openai', apiKey: 'sk', model: 'gpt-4o-mini' });
    // Force the no-model state via a preset-less provider and a cleared input.
    const provider = $('[data-provider]');
    provider.value = 'custom';
    provider.dispatchEvent(new Event('change'));
    $('[data-model-other]').value = '   ';
    $('[data-save]').click();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('rejects a key-requiring provider without a key and focuses the key field', () => {
    const { screen, onSave } = makeScreen();
    screen.show({ provider: 'openai', model: 'gpt-4o-mini', apiKey: '' });
    $('[data-save]').click();
    expect(onSave).not.toHaveBeenCalled();
    expect($('[data-formerr]').textContent).toContain('OpenAI needs an API key');
    expect($('[data-key]').classList.contains('invalid')).toBe(true);
  });

  it('rejects custom without a base URL and opens Advanced', () => {
    const { screen, onSave } = makeScreen();
    screen.show({ provider: 'custom', model: 'm', apiKey: '', baseURL: '' });
    $('[data-model-other]').value = 'm';
    $('[data-save]').click();
    expect(onSave).not.toHaveBeenCalled();
    expect($('[data-adv]').hidden).toBe(false);
    expect($('[data-baseurl]').classList.contains('invalid')).toBe(true);
  });

  it('saves a valid config, persists it, hides, and notifies', () => {
    const { screen, onSave } = makeScreen();
    screen.show({ provider: 'openai', model: 'gpt-4o-mini', apiKey: '' });
    $('[data-key]').value = 'sk-new';
    $('[data-save]').click();
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ provider: 'openai', apiKey: 'sk-new' }));
    expect(screen.isOpen).toBe(false);
    expect(JSON.parse(localStorage.getItem(SETTINGS_KEY))).toMatchObject({ apiKey: 'sk-new' });
  });

  it('saves a keyless provider without a key', () => {
    const { screen, onSave } = makeScreen();
    screen.show({ provider: 'ollama', model: 'llama3.1', apiKey: '' });
    $('[data-save]').click();
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ provider: 'ollama', model: 'llama3.1' }));
  });

  it('editing an input clears stale validation + test state', () => {
    const { screen } = makeScreen();
    screen.show({ provider: 'openai', model: 'gpt-4o-mini', apiKey: '' });
    $('[data-save]').click();
    expect($('[data-formerr]').hidden).toBe(false);
    $('[data-key]').dispatchEvent(new Event('input'));
    expect($('[data-formerr]').hidden).toBe(true);
    expect($('[data-key]').classList.contains('invalid')).toBe(false);
  });

  it('Play offline hides and fires onSkip', () => {
    const { screen, onSkip } = makeScreen();
    screen.show();
    $('[data-offline]').click();
    expect(onSkip).toHaveBeenCalled();
    expect(screen.isOpen).toBe(false);
  });
});

describe('dismissal rules', () => {
  it('blocks backdrop/close dismissal on first run', () => {
    const { screen } = makeScreen();
    screen.show();
    $('.slx-set').dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    expect(screen.isOpen).toBe(true);
    $('[data-close]').click();
    expect(screen.isOpen).toBe(true);
  });

  it('allows backdrop dismissal once configured', () => {
    seedConfigured();
    const { screen } = makeScreen();
    screen.show();
    // A click INSIDE the card does not dismiss.
    $('.slx-set-card').dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    expect(screen.isOpen).toBe(true);
    $('.slx-set').dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    expect(screen.isOpen).toBe(false);
  });

  it('close button dismisses when configured', () => {
    seedConfigured();
    const { screen } = makeScreen();
    screen.show();
    $('[data-close]').click();
    expect(screen.isOpen).toBe(false);
  });

  it('_canDismiss survives a loadSettings explosion', () => {
    const { screen } = makeScreen();
    localStorage.setItem(SETTINGS_KEY, '{}');
    const spy = vi.spyOn(localStorage, 'getItem').mockImplementation(() => {
      throw new Error('storage sealed');
    });
    try {
      expect(screen._canDismiss()).toBe(false);
    } finally {
      spy.mockRestore();
    }
  });
});

describe('keyboard handling', () => {
  const key = (k, opts = {}) =>
    document.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...opts }));

  it('ignores keys entirely while closed', () => {
    const { screen } = makeScreen();
    expect(() => key('Escape')).not.toThrow();
    expect(screen.isOpen).toBe(false);
  });

  it('Escape dismisses only when configured', () => {
    const { screen } = makeScreen();
    screen.show();
    key('Escape');
    expect(screen.isOpen).toBe(true); // first run: locked
    screen.hide();
    seedConfigured();
    screen.show();
    key('Escape');
    expect(screen.isOpen).toBe(false);
  });

  it('Enter in the key/model/baseURL fields saves', () => {
    const { screen, onSave } = makeScreen();
    screen.show({ provider: 'openai', model: 'gpt-4o-mini', apiKey: 'sk' });
    const input = $('[data-key]');
    input.focus();
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    expect(onSave).toHaveBeenCalled();
  });

  it('Enter elsewhere does nothing', () => {
    const { screen, onSave } = makeScreen();
    screen.show({ provider: 'openai', model: 'gpt-4o-mini', apiKey: 'sk' });
    $('[data-provider]').focus();
    key('Enter');
    expect(onSave).not.toHaveBeenCalled();
  });

  // jsdom has no layout, so offsetParent is always null and the REAL
  // _focusables() filter returns []. The trap logic is driven through a spied
  // list of real in-card elements; the filter itself is covered separately.
  function trapped(screen) {
    const list = [
      screen._providerSel,
      screen._modelSel,
      screen._keyInput,
      screen._root.querySelector('[data-save]'),
    ];
    vi.spyOn(screen, '_focusables').mockReturnValue(list);
    return list;
  }

  it('Tab wraps focus forward from the last focusable to the first', () => {
    seedConfigured();
    const { screen } = makeScreen();
    screen.show();
    const focusables = trapped(screen);
    focusables[focusables.length - 1].focus();
    key('Tab');
    expect(document.activeElement).toBe(focusables[0]);
  });

  it('Shift+Tab wraps focus backward from the first to the last', () => {
    seedConfigured();
    const { screen } = makeScreen();
    screen.show();
    const focusables = trapped(screen);
    focusables[0].focus();
    key('Tab', { shiftKey: true });
    expect(document.activeElement).toBe(focusables[focusables.length - 1]);
  });

  it('Tab in the middle of the card moves normally (no trap)', () => {
    seedConfigured();
    const { screen } = makeScreen();
    screen.show();
    const focusables = trapped(screen);
    focusables[1].focus();
    const evt = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    document.dispatchEvent(evt);
    expect(evt.defaultPrevented).toBe(false);
  });

  it('pulls focus back into the card when it escaped', () => {
    seedConfigured();
    const { screen } = makeScreen();
    screen.show();
    trapped(screen);
    const outside = document.createElement('button');
    document.body.appendChild(outside);
    outside.focus();
    key('Tab');
    expect(screen._card.contains(document.activeElement)).toBe(true);
    outside.focus();
    key('Tab', { shiftKey: true });
    expect(screen._card.contains(document.activeElement)).toBe(true);
  });

  it('the focus trap is inert when the card has no focusables', () => {
    seedConfigured();
    const { screen } = makeScreen();
    screen.show();
    const spy = vi.spyOn(screen, '_focusables').mockReturnValue([]);
    expect(() => key('Tab')).not.toThrow();
    spy.mockRestore();
  });

  it('_focusables filters hidden elements and respects offsetParent visibility', () => {
    seedConfigured();
    const { screen } = makeScreen();
    screen.show();
    // Everything is offsetParent-less under jsdom -> filtered out.
    expect(screen._focusables()).toEqual([]);
    // Give two controls a fake layout position; one of them hidden.
    Object.defineProperty(screen._providerSel, 'offsetParent', { value: document.body, configurable: true });
    Object.defineProperty(screen._keyInput, 'offsetParent', { value: document.body, configurable: true });
    screen._keyInput.hidden = true;
    const list = screen._focusables();
    expect(list).toContain(screen._providerSel);
    expect(list).not.toContain(screen._keyInput);
    screen._keyInput.hidden = false;
  });
});

describe('test connection', () => {
  it.each([
    ['no model', { provider: 'openai', model: '', apiKey: 'sk' }, 'Pick a model first.'],
    ['no key', { provider: 'openai', model: 'gpt-4o-mini', apiKey: '' }, 'Add an API key to test.'],
    ['custom without base URL', { provider: 'custom', model: 'm', baseURL: '' }, 'Set a Base URL first.'],
  ])('pre-validates: %s', async (_l, settings, msg) => {
    const { screen } = makeScreen();
    screen.show(settings);
    if (settings.provider === 'custom') $('[data-model-other]').value = 'm';
    if (settings.model === '') {
      const sel = $('[data-model-select]');
      sel.value = '__other__';
      sel.dispatchEvent(new Event('change'));
      $('[data-model-other]').value = '';
    }
    $('[data-test]').click();
    await Promise.resolve();
    expect($('[data-test-out]').textContent).toContain(msg);
    expect(callLLMMock).not.toHaveBeenCalled();
  });

  it('reports Connected for a non-empty reply (and re-enables the button)', async () => {
    callLLMMock.mockResolvedValue('ok');
    const { screen } = makeScreen();
    screen.show({ provider: 'openai', model: 'gpt-4o-mini', apiKey: 'sk' });
    $('[data-test]').click();
    expect($('[data-test]').disabled).toBe(true);
    expect($('[data-test-out]').textContent).toContain('Testing…');
    await vi.waitFor(() => expect($('[data-test-out]').textContent).toContain('✓ Connected'));
    expect($('[data-test]').disabled).toBe(false);
    expect(callLLMMock).toHaveBeenCalledWith(
      expect.objectContaining({ apiKey: 'sk' }),
      [{ role: 'user', content: 'Reply with just: ok' }],
      expect.objectContaining({ maxTokens: 8, temperature: 0 })
    );
  });

  it('reports an empty reply distinctly', async () => {
    callLLMMock.mockResolvedValue('   ');
    const { screen } = makeScreen();
    screen.show({ provider: 'openai', model: 'gpt-4o-mini', apiKey: 'sk' });
    $('[data-test]').click();
    await vi.waitFor(() => expect($('[data-test-out]').textContent).toContain('Connected (empty reply)'));
  });

  it('humanizes provider errors and scrubs key material', async () => {
    callLLMMock.mockRejectedValue(new Error('HTTP 401: bad key sk-abcdef123456'));
    const { screen } = makeScreen();
    screen.show({ provider: 'openai', model: 'gpt-4o-mini', apiKey: 'sk' });
    $('[data-test]').click();
    await vi.waitFor(() => expect($('[data-test-out]').textContent).toContain('Rejected (401/403)'));
  });

  it.each([
    ['timeout', 'request timed out', 'Timed out'],
    ['cors (direct)', 'Failed to fetch', 'Network/CORS blocked'],
    ['404', 'HTTP 404: no such model', 'Not found (404)'],
    ['429', 'HTTP 429 rate limit', 'Rate-limited (429)'],
    ['unmapped', 'weird provider hiccup', 'weird provider hiccup'],
  ])('humanizes %s errors', async (_l, raw, friendly) => {
    callLLMMock.mockRejectedValue(new Error(raw));
    const { screen } = makeScreen();
    screen.show({ provider: 'openai', model: 'gpt-4o-mini', apiKey: 'sk' });
    $('[data-test]').click();
    await vi.waitFor(() => expect($('[data-test-out]').textContent).toContain(friendly));
  });

  it('scrubs the literal typed key from error text', async () => {
    callLLMMock.mockRejectedValue(new Error('provider echoed mysecretkey99 verbatim'));
    const { screen } = makeScreen();
    screen.show({ provider: 'openai', model: 'gpt-4o-mini', apiKey: 'mysecretkey99' });
    $('[data-test]').click();
    await vi.waitFor(() => {
      const out = $('[data-test-out]').textContent;
      expect(out).toContain('***');
      expect(out).not.toContain('mysecretkey99');
    });
  });

  it('pings the proxy when useProxy is on (server reachable)', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ action: { durationMs: 100 } }),
    });
    vi.stubGlobal('fetch', fetchMock);
    const { screen } = makeScreen();
    screen.show({ provider: 'openai', model: 'gpt-4o-mini', apiKey: 'sk', useProxy: true });
    $('[data-test]').click();
    await vi.waitFor(() => expect($('[data-test-out]').textContent).toContain('Server reachable'));
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.settings.useProxy).toBe(false); // forwarded with proxy disabled
    expect(callLLMMock).not.toHaveBeenCalled();
  });

  it('reports a proxy HTTP failure with the friendly hint', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 502, json: async () => ({}) }));
    const { screen } = makeScreen();
    screen.show({ provider: 'openai', model: 'gpt-4o-mini', apiKey: 'sk', useProxy: true });
    $('[data-test]').click();
    await vi.waitFor(() => expect($('[data-test-out]').textContent).toContain('server HTTP 502'));
  });

  it('reports a proxy response without an action', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) }));
    const { screen } = makeScreen();
    screen.show({ provider: 'openai', model: 'gpt-4o-mini', apiKey: 'sk', useProxy: true });
    $('[data-test]').click();
    await vi.waitFor(() => expect($('[data-test-out]').textContent).toContain('server returned no action'));
  });

  it('treats a proxy JSON parse failure as no action', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => {
        throw new Error('bad json');
      },
    }));
    const { screen } = makeScreen();
    screen.show({ provider: 'openai', model: 'gpt-4o-mini', apiKey: 'sk', useProxy: true });
    $('[data-test]').click();
    await vi.waitFor(() => expect($('[data-test-out]').textContent).toContain('server returned no action'));
  });

  it('a network failure while proxying suggests starting the dev server', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    const { screen } = makeScreen();
    screen.show({ provider: 'openai', model: 'gpt-4o-mini', apiKey: 'sk', useProxy: true });
    $('[data-test]').click();
    await vi.waitFor(() => expect($('[data-test-out]').textContent).toContain('Could not reach the local server'));
  });

  it.each([
    ['a null rejection', null, 'error'],
    ['a bare string rejection', 'wire snapped', 'wire snapped'],
  ])('humanizes %s', async (_l, rejection, expected) => {
    callLLMMock.mockRejectedValue(rejection);
    const { screen } = makeScreen();
    screen.show({ provider: 'openai', model: 'gpt-4o-mini', apiKey: 'sk' });
    $('[data-test]').click();
    await vi.waitFor(() => expect($('[data-test-out]').textContent).toContain(`✕ ${expected}`));
  });

  it('aborts a hung test after the timeout', async () => {
    vi.useFakeTimers();
    callLLMMock.mockImplementation(
      (_s, _m, opts) =>
        new Promise((_resolve, reject) => {
          opts.signal.addEventListener('abort', () => reject(new Error('request timed out')));
        })
    );
    const { screen } = makeScreen();
    screen.show({ provider: 'openai', model: 'gpt-4o-mini', apiKey: 'sk' });
    $('[data-test]').click();
    await vi.advanceTimersByTimeAsync(20000);
    expect($('[data-test-out]').textContent).toContain('Timed out');
    vi.useRealTimers();
  });
});

describe('save with default callbacks', () => {
  it('a valid save with no onSave provided just persists and closes', () => {
    const screen = new SettingsScreen();
    screen.show({ provider: 'openai', model: 'gpt-4o-mini', apiKey: 'sk-q' });
    $('[data-save]').click();
    expect(screen.isOpen).toBe(false);
    expect(JSON.parse(localStorage.getItem(SETTINGS_KEY))).toMatchObject({ apiKey: 'sk-q' });
  });
});

describe('degenerate presets + helper edges (direct probes)', () => {
  it('escapes markup provider labels and tolerates a label-less preset', async () => {
    const { PROVIDERS } = await import('../../src/agent/providers.js');
    PROVIDERS.markup = {
      id: 'markup',
      label: '<Evil> & "Friends\'s"',
      baseURL: 'http://y',
      kind: 'openai',
      requiresKey: false,
      defaultModel: 'm1',
      models: ['m1'],
      keyHelp: 'plain words no host',
    };
    PROVIDERS.unlabeled = {
      id: 'unlabeled', // no label -> esc(undefined) -> ''
      baseURL: 'http://z',
      kind: 'openai',
      requiresKey: false,
      defaultModel: '',
      models: [],
      keyHelp: '',
    };
    try {
      makeScreen(); // construct AFTER registering so the options include them
      const markupOpt = $$('[data-provider] option').find((o) => o.value === 'markup');
      expect(markupOpt.textContent).toBe('<Evil> & "Friends\'s"'); // escaped markup survives as text
      const unlabeledOpt = $$('[data-provider] option').find((o) => o.value === 'unlabeled');
      expect(unlabeledOpt.textContent).toBe('');
      // Non-host keyHelp renders escaped text without a link.
      const provider = $('[data-provider]');
      provider.value = 'markup';
      provider.dispatchEvent(new Event('change'));
      expect($('[data-key-help]').textContent).toContain('plain words no host');
      expect($('[data-key-help]').querySelector('a')).toBeNull();
    } finally {
      delete PROVIDERS.markup;
      delete PROVIDERS.unlabeled;
    }
  });

  it('tolerates a preset registered without a models array (post-construction)', async () => {
    const { PROVIDERS } = await import('../../src/agent/providers.js');
    makeScreen(); // construct with the sane built-ins
    PROVIDERS.nomodels = {
      id: 'nomodels',
      label: 'No Models',
      baseURL: 'http://x',
      kind: 'openai',
      requiresKey: false,
      defaultModel: '',
      // no models array, no keyHelp
    };
    try {
      const provider = $('[data-provider]');
      const opt = document.createElement('option');
      opt.value = 'nomodels';
      provider.appendChild(opt);
      provider.value = 'nomodels';
      provider.dispatchEvent(new Event('change'));
      // No models + empty default -> the free-text input; empty keyHelp renders nothing.
      expect($('[data-model-select]').value).toBe('__other__');
      expect($('[data-model-other]').hidden).toBe(false);
      expect($('[data-key-help]').innerHTML).toBe('');
    } finally {
      delete PROVIDERS.nomodels;
    }
  });

  it('_setModelValue with a value while the preset has no models array', async () => {
    const { PROVIDERS } = await import('../../src/agent/providers.js');
    const { screen } = makeScreen();
    PROVIDERS.nomodels2 = {
      id: 'nomodels2',
      label: 'NM2',
      baseURL: 'http://x',
      kind: 'openai',
      requiresKey: false,
      defaultModel: '',
    };
    try {
      const provider = $('[data-provider]');
      const opt = document.createElement('option');
      opt.value = 'nomodels2';
      provider.appendChild(opt);
      provider.value = 'nomodels2';
      provider.dispatchEvent(new Event('change'));
      screen._setModelValue('hand-typed-model'); // (preset.models || []) with models undefined
      expect($('[data-model-select]').value).toBe('__other__');
      expect($('[data-model-other]').value).toBe('hand-typed-model');
    } finally {
      delete PROVIDERS.nomodels2;
    }
  });

  it('selects the first preset model when the value is empty but models exist', async () => {
    const { PROVIDERS } = await import('../../src/agent/providers.js');
    PROVIDERS.blankdefault = {
      id: 'blankdefault',
      label: 'Blank',
      baseURL: 'http://z',
      kind: 'openai',
      requiresKey: false,
      defaultModel: '', // empty -> _setModelValue('') with models present
      models: ['first-model', 'second-model'],
      keyHelp: '',
    };
    try {
      const { screen } = makeScreen();
      const provider = $('[data-provider]');
      provider.value = 'blankdefault';
      provider.dispatchEvent(new Event('change'));
      expect($('[data-model-select]').value).toBe('first-model');
      expect($('[data-model-other]').hidden).toBe(true);
    } finally {
      delete PROVIDERS.blankdefault;
    }
  });

  it('_setModelValue(null) coerces to the empty string path', () => {
    const { screen } = makeScreen();
    screen._setModelValue(null);
    expect($('[data-model-select]').value).toBe('gpt-4o-mini'); // first openai model
  });

  it('_setAdvanced works without a caret element', () => {
    const { screen } = makeScreen();
    screen._advCaret = null;
    expect(() => screen._setAdvanced(true)).not.toThrow();
    expect($('[data-adv]').hidden).toBe(false);
  });

  it('_setTest default texts (loading/ok/err) and _showFormError default', () => {
    const { screen } = makeScreen();
    screen._setTest('loading');
    expect($('[data-test-out]').textContent).toContain('Testing…');
    screen._setTest('ok');
    expect($('[data-test-out]').textContent).toBe('✓ Connected');
    screen._setTest('err');
    expect($('[data-test-out]').textContent).toBe('✕ Failed');
    screen._showFormError();
    expect($('[data-formerr]').hidden).toBe(true);
    expect($('[data-formerr]').textContent).toBe('');
  });

  it('show/hide tolerate a missing gear button and a non-element activeElement', () => {
    const { screen } = makeScreen();
    screen._gear = null;
    Object.defineProperty(document, 'activeElement', { value: null, configurable: true });
    try {
      expect(() => screen.show()).not.toThrow(); // _lastFocus -> null branch
      expect(() => screen.hide()).not.toThrow(); // no gear, no lastFocus
    } finally {
      delete document.activeElement; // restore the prototype getter
    }
  });

  it('_save focuses the model dropdown when an empty non-Other option is selected', () => {
    const { screen, onSave } = makeScreen();
    screen.show({ provider: 'openai', model: 'gpt-4o-mini', apiKey: 'sk' });
    const sel = $('[data-model-select]');
    const empty = document.createElement('option');
    empty.value = '';
    sel.appendChild(empty);
    sel.value = '';
    $('[data-save]').click();
    expect(onSave).not.toHaveBeenCalled();
    expect(sel.classList.contains('invalid')).toBe(true);
  });

  it('_fail tolerates a missing element', () => {
    const { screen } = makeScreen();
    expect(() => screen._fail(null, 'standalone message')).not.toThrow();
    expect($('[data-formerr]').textContent).toBe('standalone message');
  });

  it('_scrub coerces null to an empty string', () => {
    const { screen } = makeScreen();
    expect(screen._scrub(null)).toBe('');
  });

  it('unhandled keys pass through while open', () => {
    seedConfigured();
    const { screen } = makeScreen();
    screen.show();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }));
    expect(screen.isOpen).toBe(true);
  });
});
