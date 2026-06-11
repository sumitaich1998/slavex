// =============================================================================
// test/unit/InputManager.test.js — unified command-input layer (jsdom).
// =============================================================================
// InputManager builds a Voice internally. To exercise the voice wiring we install
// the same FakeSR recognizer used by the Voice suite; for everything else Voice
// can stay unsupported (no SpeechRecognition on window).
import { InputManager } from '../../src/input/InputManager.js';
import { Voice } from '../../src/voice/Voice.js';

class FakeSR {
  constructor() {
    this.onresult = null;
    this.onstart = null;
    this.onerror = null;
    this.onend = null;
    FakeSR.instances.push(this);
  }
  start() {
    this.onstart && this.onstart();
  }
  stop() {
    this.onend && this.onend();
  }
}
FakeSR.instances = [];

const installSR = () => {
  window.SpeechRecognition = FakeSR;
};
const resultEvent = (results, resultIndex = 0) => ({ resultIndex, results });
const finalRes = (transcript) => ({ isFinal: true, 0: { transcript } });
const interimRes = (transcript) => ({ isFinal: false, 0: { transcript } });

beforeEach(() => {
  FakeSR.instances = [];
  delete window.SpeechRecognition;
  delete window.webkitSpeechRecognition;
});

afterEach(() => {
  delete window.SpeechRecognition;
  delete window.webkitSpeechRecognition;
});

describe('InputManager — constructor callbacks', () => {
  it('uses provided callbacks', () => {
    const onCommand = vi.fn();
    const im = new InputManager({ onCommand });
    im.submitCommand('jump');
    expect(onCommand).toHaveBeenCalledWith('jump', { source: 'controller' });
  });

  it('falls back to no-op callbacks when none are provided', () => {
    installSR();
    const im = new InputManager(); // all defaults → () => {}
    im.startVoice(); // onStateChange('listening') → _onVoiceStateChange no-op
    const rec = FakeSR.instances[0];
    rec.onresult(resultEvent([interimRes('hi')])); // onInterim → _onInterim no-op
    rec.onresult(resultEvent([finalRes('wave')])); // onResult → _emit → _onCommand no-op
    im.submitCommand('extra'); // _onCommand no-op again
    expect(im.voiceSupported).toBe(true); // got here without throwing
  });
});

describe('InputManager.submitCommand / _emit', () => {
  it('defaults the source to "controller"', () => {
    const onCommand = vi.fn();
    new InputManager({ onCommand }).submitCommand('sit');
    expect(onCommand).toHaveBeenCalledWith('sit', { source: 'controller' });
  });

  it('passes an explicit source through', () => {
    const onCommand = vi.fn();
    new InputManager({ onCommand }).submitCommand('sit', 'keyboard');
    expect(onCommand).toHaveBeenCalledWith('sit', { source: 'keyboard' });
  });

  it('trims surrounding whitespace before dispatching', () => {
    const onCommand = vi.fn();
    new InputManager({ onCommand }).submitCommand('   wave  ');
    expect(onCommand).toHaveBeenCalledWith('wave', { source: 'controller' });
  });

  it.each([
    ['empty string', ''],
    ['whitespace only', '   '],
    ['null', null],
    ['undefined', undefined],
  ])('does not dispatch for %s', (_label, value) => {
    const onCommand = vi.fn();
    new InputManager({ onCommand }).submitCommand(value);
    expect(onCommand).not.toHaveBeenCalled();
  });
});

describe('InputManager.submitText', () => {
  it('emits with source "text"', () => {
    const onCommand = vi.fn();
    new InputManager({ onCommand }).submitText('walk to the kitchen');
    expect(onCommand).toHaveBeenCalledWith('walk to the kitchen', { source: 'text' });
  });
});

describe('InputManager — voice delegation', () => {
  it('startVoice begins a continuous session', () => {
    const im = new InputManager({});
    const spy = vi.spyOn(im.voice, 'start');
    im.startVoice();
    expect(spy).toHaveBeenCalledWith({ continuous: true });
  });

  it('stopVoice stops the session', () => {
    const im = new InputManager({});
    const spy = vi.spyOn(im.voice, 'stop');
    im.stopVoice();
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('toggleVoice toggles the session', () => {
    const im = new InputManager({});
    const spy = vi.spyOn(im.voice, 'toggle');
    im.toggleVoice();
    expect(spy).toHaveBeenCalledTimes(1);
  });
});

describe('InputManager — getters', () => {
  it('voiceSupported is false without a SpeechRecognition API', () => {
    expect(new InputManager({}).voiceSupported).toBe(false);
  });

  it('voiceSupported is true when the API exists', () => {
    installSR();
    expect(new InputManager({}).voiceSupported).toBe(true);
  });

  it('voiceListening reflects the underlying Voice state', () => {
    installSR();
    const im = new InputManager({});
    expect(im.voiceListening).toBe(false);
    im.startVoice();
    expect(im.voiceListening).toBe(true);
  });

  it('voice returns the underlying Voice instance', () => {
    expect(new InputManager({}).voice).toBeInstanceOf(Voice);
  });
});

describe('InputManager — voice result wiring', () => {
  it('routes onResult, onInterim and onStateChange to the manager callbacks', () => {
    installSR();
    const onCommand = vi.fn();
    const onInterim = vi.fn();
    const onVoiceStateChange = vi.fn();
    const im = new InputManager({ onCommand, onInterim, onVoiceStateChange });
    im.startVoice(); // → onstart → onStateChange('listening', undefined)
    const rec = FakeSR.instances[0];

    rec.onresult(resultEvent([interimRes('rai')]));
    rec.onresult(resultEvent([finalRes('raise your arm')]));
    rec.onerror({ error: 'not-allowed' }); // fatal → onStateChange('error', detail)

    expect(onVoiceStateChange).toHaveBeenCalledWith('listening', undefined);
    expect(onVoiceStateChange).toHaveBeenCalledWith('error', 'not-allowed');
    expect(onInterim).toHaveBeenCalledWith('rai');
    expect(onCommand).toHaveBeenCalledWith('raise your arm', { source: 'voice' });
  });
});

describe('InputManager — in-headset text entry (dom-overlay)', () => {
  it('builds the overlay lazily and returns the same element on re-access', () => {
    const im = new InputManager({});
    const el1 = im.textEntryElement;
    const el2 = im.textEntryElement;
    expect(el1).toBeInstanceOf(HTMLElement);
    expect(el1).toBe(el2);
    expect(el1.classList.contains('slx-xr-textentry')).toBe(true);
    expect(document.body.contains(el1)).toBe(true);
    expect(el1.querySelector('input')).not.toBeNull();
    expect(el1.querySelectorAll('button')).toHaveLength(2);
  });

  it('openTextEntry shows the overlay and focuses the input on the next tick', () => {
    vi.useFakeTimers();
    const im = new InputManager({});
    const el = im.textEntryElement;
    const input = el.querySelector('input');
    const focusSpy = vi.spyOn(input, 'focus');
    const selectSpy = vi.spyOn(input, 'select');

    im.openTextEntry();
    expect(el.style.display).toBe('grid');
    vi.runAllTimers();
    expect(focusSpy).toHaveBeenCalled();
    expect(selectSpy).toHaveBeenCalled();
  });

  it('openTextEntry swallows a focus() error', () => {
    vi.useFakeTimers();
    const im = new InputManager({});
    const input = im.textEntryElement.querySelector('input');
    vi.spyOn(input, 'focus').mockImplementation(() => {
      throw new Error('not focusable');
    });
    im.openTextEntry();
    expect(() => vi.runAllTimers()).not.toThrow();
  });

  it('closeTextEntry hides the overlay and blurs the input', () => {
    const im = new InputManager({});
    const el = im.textEntryElement;
    const input = el.querySelector('input');
    const blurSpy = vi.spyOn(input, 'blur');
    im.openTextEntry();
    im.closeTextEntry();
    expect(el.style.display).toBe('none');
    expect(blurSpy).toHaveBeenCalled();
  });

  it('closeTextEntry is a safe no-op before the overlay is built', () => {
    const im = new InputManager({});
    expect(() => im.closeTextEntry()).not.toThrow();
  });

  it('Enter submits the typed command (source "keyboard"), clears and closes', () => {
    const onCommand = vi.fn();
    const im = new InputManager({ onCommand });
    const el = im.textEntryElement;
    const input = el.querySelector('input');
    im.openTextEntry();
    input.value = '  do a backflip ';
    const ev = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true });
    input.dispatchEvent(ev);

    expect(ev.defaultPrevented).toBe(true);
    expect(onCommand).toHaveBeenCalledWith('do a backflip', { source: 'keyboard' });
    expect(input.value).toBe('');
    expect(el.style.display).toBe('none');
  });

  it('Escape closes the overlay without submitting', () => {
    const onCommand = vi.fn();
    const im = new InputManager({ onCommand });
    const el = im.textEntryElement;
    const input = el.querySelector('input');
    im.openTextEntry();
    input.value = 'unsent';
    const ev = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
    input.dispatchEvent(ev);

    expect(ev.defaultPrevented).toBe(true);
    expect(el.style.display).toBe('none');
    expect(onCommand).not.toHaveBeenCalled();
  });

  it('other keys are ignored', () => {
    const onCommand = vi.fn();
    const im = new InputManager({ onCommand });
    const el = im.textEntryElement;
    const input = el.querySelector('input');
    im.openTextEntry();
    input.value = 'typing';
    const ev = new KeyboardEvent('keydown', { key: 'a', cancelable: true });
    input.dispatchEvent(ev);

    expect(ev.defaultPrevented).toBe(false);
    expect(el.style.display).toBe('grid'); // still open
    expect(onCommand).not.toHaveBeenCalled();
  });

  it('the Send button submits a non-empty command', () => {
    const onCommand = vi.fn();
    const im = new InputManager({ onCommand });
    const el = im.textEntryElement;
    const input = el.querySelector('input');
    const sendBtn = el.querySelectorAll('button')[0];
    input.value = 'wave';
    sendBtn.click();
    expect(onCommand).toHaveBeenCalledWith('wave', { source: 'keyboard' });
    expect(el.style.display).toBe('none');
  });

  it('the Close button hides the overlay without submitting', () => {
    const onCommand = vi.fn();
    const im = new InputManager({ onCommand });
    const el = im.textEntryElement;
    const cancelBtn = el.querySelectorAll('button')[1];
    im.openTextEntry();
    cancelBtn.click();
    expect(el.style.display).toBe('none');
    expect(onCommand).not.toHaveBeenCalled();
  });

  it('submitting an empty / whitespace input clears + closes but does not emit', () => {
    const onCommand = vi.fn();
    const im = new InputManager({ onCommand });
    const el = im.textEntryElement;
    const input = el.querySelector('input');
    const sendBtn = el.querySelectorAll('button')[0];
    im.openTextEntry();
    input.value = '   ';
    sendBtn.click();
    expect(onCommand).not.toHaveBeenCalled();
    expect(input.value).toBe('');
    expect(el.style.display).toBe('none');
  });
});
