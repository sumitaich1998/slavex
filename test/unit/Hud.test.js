// =============================================================================
// Hud.test.js — the on-screen overlay: DOM structure, wiring, and public API.
// Pure jsdom; no three.js involved.
// =============================================================================
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Hud } from '../../src/ui/Hud.js';

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];

afterEach(() => {
  vi.useRealTimers();
});

describe('construction', () => {
  it('injects the style block once and builds the overlay', () => {
    new Hud();
    expect(document.getElementById('slavex-hud-style')).toBeTruthy();
    expect($('.slx-hud')).toBeTruthy();
    expect($('.slx-mic')).toBeTruthy();
    expect($('.slx-input')).toBeTruthy();
    expect($('.slx-log')).toBeTruthy();
    expect($('.slx-status').textContent).toBe('ready');
  });

  it('does not duplicate the style block for a second HUD', () => {
    new Hud();
    new Hud();
    expect($$('#slavex-hud-style')).toHaveLength(1);
    expect($$('.slx-hud')).toHaveLength(2);
  });

  it('defaults all callbacks to no-ops (no opts)', () => {
    new Hud();
    expect(() => {
      $('.slx-mic').click();
      $$('.slx-seg-btn')[0].click();
      $('.slx-input').value = 'something';
      $('.slx-inputrow').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    }).not.toThrow();
  });

  it('renders the example commands in the help panel', () => {
    new Hud();
    const examples = $$('.slx-example');
    expect(examples.length).toBeGreaterThanOrEqual(6);
    expect(examples[0].textContent).toContain('raise your right arm');
  });

  it('starts with only the mannequin available', () => {
    new Hud();
    expect($('.slx-seg-btn[data-body="mannequin"]').disabled).toBe(false);
    expect($('.slx-seg-btn[data-body="human"]').disabled).toBe(true);
  });
});

describe('mic button + form submission', () => {
  it('clicking the mic invokes onMicToggle', () => {
    const onMicToggle = vi.fn();
    new Hud({ onMicToggle });
    $('.slx-mic').click();
    expect(onMicToggle).toHaveBeenCalledTimes(1);
  });

  it('submitting text invokes onSubmit and clears the input', () => {
    const onSubmit = vi.fn();
    new Hud({ onSubmit });
    const input = $('.slx-input');
    input.value = '  wave at me  ';
    $('.slx-inputrow').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    expect(onSubmit).toHaveBeenCalledWith('wave at me');
    expect(input.value).toBe('');
  });

  it.each([[''], ['   ']])('ignores submission of %j', (value) => {
    const onSubmit = vi.fn();
    new Hud({ onSubmit });
    $('.slx-input').value = value;
    $('.slx-inputrow').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

describe('help panel', () => {
  it('toggles open/closed via the ? button with aria sync', () => {
    new Hud();
    const btn = $('.slx-help-btn');
    const help = $('.slx-help');
    expect(help.hidden).toBe(true);
    btn.click();
    expect(help.hidden).toBe(false);
    expect(help.getAttribute('aria-hidden')).toBe('false');
    expect(btn.getAttribute('aria-expanded')).toBe('true');
    btn.click();
    expect(help.hidden).toBe(true);
  });

  it('Escape closes the help only when open', () => {
    new Hud();
    const help = $('.slx-help');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); // closed: no-op
    expect(help.hidden).toBe(true);
    $('.slx-help-btn').click();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(help.hidden).toBe(true);
  });

  it('other keys do not close the help', () => {
    new Hud();
    $('.slx-help-btn').click();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }));
    expect($('.slx-help').hidden).toBe(false);
  });

  it('clicking an example fills the input, focuses it, and closes help', () => {
    new Hud();
    $('.slx-help-btn').click();
    $$('.slx-example')[1].click();
    expect($('.slx-input').value).toBe('point your left index finger down');
    expect($('.slx-help').hidden).toBe(true);
  });
});

describe('body segmented control', () => {
  it('fires onSelectBody only for available bodies', () => {
    const onSelectBody = vi.fn();
    const hud = new Hud({ onSelectBody });
    $('.slx-seg-btn[data-body="human"]').click(); // disabled -> ignored
    expect(onSelectBody).not.toHaveBeenCalled();
    $('.slx-seg-btn[data-body="mannequin"]').click();
    expect(onSelectBody).toHaveBeenCalledWith('mannequin');

    hud.setBodyOptions(['mannequin', 'human'], 'mannequin');
    $('.slx-seg-btn[data-body="human"]').click();
    expect(onSelectBody).toHaveBeenCalledWith('human');
  });

  it('ignores clicks on a body not in the available set even if enabled', () => {
    const onSelectBody = vi.fn();
    const hud = new Hud({ onSelectBody });
    const humanBtn = $('.slx-seg-btn[data-body="human"]');
    humanBtn.disabled = false; // force-enable; availability still gates
    humanBtn.click();
    expect(onSelectBody).not.toHaveBeenCalled();
  });

  it('setBodyOptions enables/disables buttons with explanatory tooltips', () => {
    const hud = new Hud();
    const human = $('.slx-seg-btn[data-body="human"]');
    expect(human.title).toContain('isn’t available');
    expect(human.querySelector('.slx-seg-sub').textContent).toBe('soon');

    hud.setBodyOptions(['mannequin', 'human'], 'human');
    expect(human.disabled).toBe(false);
    expect(human.hasAttribute('title')).toBe(false);
    expect(human.querySelector('.slx-seg-sub').textContent).toBe('');
    expect($('.slx-seg').dataset.active).toBe('human');
  });

  it.each([
    ['empty list', []],
    ['non-array', 'nope'],
    ['null', null],
  ])('defaults %s to mannequin-only', (_l, list) => {
    const hud = new Hud();
    hud.setBodyOptions(list, 'human');
    expect($('.slx-seg-btn[data-body="human"]').disabled).toBe(true);
    expect($('.slx-seg').dataset.active).toBe('mannequin');
  });

  it('falls back to mannequin when the requested active body is unavailable', () => {
    const hud = new Hud();
    hud.setBodyOptions(['mannequin'], 'human');
    expect($('.slx-seg').dataset.active).toBe('mannequin');
  });

  it('labels an unknown body button "Unavailable" when disabled', () => {
    const hud = new Hud();
    const btn = $('.slx-seg-btn[data-body="mannequin"]');
    btn.dataset.body = 'cyborg'; // unknown body id
    hud.setBodyOptions(['human'], 'human');
    expect(btn.title).toBe('Unavailable');
    btn.dataset.body = 'mannequin';
  });

  it('tolerates a button whose sub-label element was removed', () => {
    const hud = new Hud();
    $('.slx-seg-btn[data-body="human"] .slx-seg-sub').remove();
    expect(() => hud.setBodyOptions(['mannequin', 'human'], 'mannequin')).not.toThrow();
    expect($('.slx-seg-btn[data-body="human"]').disabled).toBe(false);
  });

  it('setActiveBody syncs the thumb position and aria-pressed', () => {
    const hud = new Hud();
    hud.setActiveBody('human');
    expect($('.slx-seg').dataset.active).toBe('human');
    expect($('.slx-seg-btn[data-body="human"]').getAttribute('aria-pressed')).toBe('true');
    expect($('.slx-seg-btn[data-body="mannequin"]').getAttribute('aria-pressed')).toBe('false');
    hud.setActiveBody('anything-else');
    expect($('.slx-seg').dataset.active).toBe('mannequin');
  });
});

describe('setMicActive / setTranscript / setStatus', () => {
  it('setMicActive toggles the live pulse + aria-pressed', () => {
    const hud = new Hud();
    hud.setMicActive(true);
    expect($('.slx-mic').classList.contains('live')).toBe(true);
    expect($('.slx-mic').getAttribute('aria-pressed')).toBe('true');
    hud.setMicActive(0);
    expect($('.slx-mic').classList.contains('live')).toBe(false);
  });

  it('setTranscript renders text, interim style, and the empty state', () => {
    const hud = new Hud();
    hud.setTranscript('hello there', true);
    const t = $('.slx-transcript');
    expect(t.textContent).toBe('hello there');
    expect(t.classList.contains('interim')).toBe(true);
    expect(t.dataset.empty).toBe('false');

    hud.setTranscript('final words', false);
    expect(t.classList.contains('interim')).toBe(false);

    hud.setTranscript(null);
    expect(t.textContent).toBe('');
    expect(t.dataset.empty).toBe('true');
  });

  it('setStatus flags error-ish text', () => {
    const hud = new Hud();
    const el = $('.slx-status');
    for (const bad of ['mic error: denied', 'request failed', 'timed out', 'voice not supported here']) {
      hud.setStatus(bad);
      expect(el.classList.contains('error')).toBe(true);
    }
    hud.setStatus('ready');
    expect(el.classList.contains('error')).toBe(false);
    hud.setStatus(undefined);
    expect(el.textContent).toBe('');
  });
});

describe('thinking indicator', () => {
  it('turns on with a ticking elapsed counter and escalating labels', () => {
    vi.useFakeTimers();
    const nowSpy = vi.spyOn(performance, 'now');
    let t = 0;
    nowSpy.mockImplementation(() => t);
    const hud = new Hud();
    hud.setThinking(true);
    expect($('.slx-thinking').classList.contains('on')).toBe(true);
    expect($('.slx-think-text').textContent).toBe('Thinking…');
    expect($('.slx-think-time').textContent).toBe('0.0s');

    t = 9000;
    vi.advanceTimersByTime(200);
    expect($('.slx-think-text').textContent).toBe('Reasoning…');
    expect($('.slx-think-time').textContent).toBe('9.0s');

    t = 21000;
    vi.advanceTimersByTime(200);
    expect($('.slx-think-text').textContent).toBe('Still working (heavy model)…');
    expect($('.slx-think-time').textContent).toBe('21s'); // >=10s rounds

    t = 46000;
    vi.advanceTimersByTime(200);
    expect($('.slx-think-text').textContent).toBe('Deep reasoning — almost there…');

    hud.setThinking(false);
    expect($('.slx-thinking').classList.contains('on')).toBe(false);
    nowSpy.mockRestore();
  });

  it('restarting thinking clears the previous interval', () => {
    vi.useFakeTimers();
    const hud = new Hud();
    hud.setThinking(true);
    hud.setThinking(true); // must clear + restart, not stack
    vi.advanceTimersByTime(400);
    hud.setThinking(false);
    hud.setThinking(false); // idempotent off
    expect($('.slx-thinking').classList.contains('on')).toBe(false);
  });

  it('falls back to Date.now when performance is unavailable', () => {
    vi.useFakeTimers();
    const orig = globalThis.performance;
    vi.stubGlobal('performance', undefined);
    try {
      const hud = new Hud();
      hud.setThinking(true);
      vi.advanceTimersByTime(200);
      expect($('.slx-think-time').textContent).toMatch(/s$/);
      hud.setThinking(false);
    } finally {
      vi.stubGlobal('performance', orig);
      vi.unstubAllGlobals();
    }
  });
});

describe('command log', () => {
  it.each([
    ['you', 'You'],
    ['man', 'Man'],
    ['sys', 'System'],
    ['weird-role', 'System'],
  ])('renders role %s as "%s"', (role, who) => {
    const hud = new Hud();
    hud.addLog(role, 'message body');
    const msg = $('.slx-log .slx-msg:last-child');
    expect(msg.querySelector('.slx-msg-who').textContent).toBe(who);
    expect(msg.querySelector('.slx-msg-text').textContent).toBe('message body');
  });

  it('coerces null text to an empty string', () => {
    const hud = new Hud();
    hud.addLog('you', null);
    expect($('.slx-msg-text').textContent).toBe('');
  });

  it('bounds the log to 150 entries', () => {
    const hud = new Hud();
    for (let i = 0; i < 160; i++) hud.addLog('sys', `line ${i}`);
    const log = $('.slx-log');
    expect(log.childElementCount).toBe(150);
    expect(log.firstChild.querySelector('.slx-msg-text').textContent).toBe('line 10');
    expect(log.lastChild.querySelector('.slx-msg-text').textContent).toBe('line 159');
  });
});
