// =============================================================================
// test/unit/Voice.test.js — exhaustive coverage of the Web Speech wrapper.
// =============================================================================
// Web Speech is not in jsdom, so we install a fake recognizer on window BEFORE
// constructing Voice. The fake mirrors the real engine's event surface: start()
// synchronously fires onstart (or throws when armed), stop() synchronously fires
// onend. Each instance is recorded so a test can drive onresult/onerror directly.
import { Voice } from '../../src/voice/Voice.js';

class FakeSR {
  constructor() {
    this.lang = '';
    this.interimResults = false;
    this.maxAlternatives = 1;
    this.continuous = false;
    this.onresult = null;
    this.onstart = null;
    this.onerror = null;
    this.onend = null;
    FakeSR.instances.push(this);
  }
  start() {
    if (FakeSR.throwOnStart) throw new Error('already started');
    this.onstart && this.onstart();
  }
  stop() {
    this.onend && this.onend();
  }
}
FakeSR.instances = [];
FakeSR.throwOnStart = false;

function installSR(which = 'SpeechRecognition') {
  window[which] = FakeSR;
}

function makeVoice(opts = {}) {
  const onResult = vi.fn();
  const onInterim = vi.fn();
  const onStateChange = vi.fn();
  const voice = new Voice({ onResult, onInterim, onStateChange, ...opts });
  const rec = FakeSR.instances[FakeSR.instances.length - 1];
  return { voice, rec, onResult, onInterim, onStateChange };
}

/** Build a SpeechRecognition-style result event. */
function resultEvent(results, resultIndex = 0) {
  return { resultIndex, results };
}
function finalRes(transcript) {
  return { isFinal: true, 0: { transcript } };
}
function interimRes(transcript) {
  return { isFinal: false, 0: { transcript } };
}

beforeEach(() => {
  FakeSR.instances = [];
  FakeSR.throwOnStart = false;
  delete window.SpeechRecognition;
  delete window.webkitSpeechRecognition;
});

afterEach(() => {
  delete window.SpeechRecognition;
  delete window.webkitSpeechRecognition;
});

describe('Voice — unsupported environment (no SpeechRecognition)', () => {
  it('reports supported=false and creates no recognizer', () => {
    const { voice } = makeVoice();
    expect(voice.supported).toBe(false);
    expect(FakeSR.instances).toHaveLength(0);
  });

  it('start / stop / toggle are no-ops and never throw', () => {
    const { voice, onStateChange } = makeVoice();
    expect(() => voice.start()).not.toThrow();
    expect(() => voice.start({ continuous: true })).not.toThrow();
    expect(() => voice.stop()).not.toThrow();
    expect(() => voice.toggle()).not.toThrow();
    expect(voice.listening).toBe(false);
    expect(voice.continuous).toBe(false);
    expect(onStateChange).not.toHaveBeenCalled();
  });
});

describe('Voice — constructor wiring (supported)', () => {
  it('detects window.SpeechRecognition and configures the recognizer', () => {
    installSR('SpeechRecognition');
    const { voice, rec } = makeVoice();
    expect(voice.supported).toBe(true);
    expect(rec.interimResults).toBe(true);
    expect(rec.continuous).toBe(false);
    expect(rec.maxAlternatives).toBe(1);
    expect(rec.lang).toBe('en-US');
    expect(typeof rec.onresult).toBe('function');
    expect(typeof rec.onstart).toBe('function');
    expect(typeof rec.onerror).toBe('function');
    expect(typeof rec.onend).toBe('function');
  });

  it('detects the webkit-prefixed API too', () => {
    installSR('webkitSpeechRecognition');
    const { voice } = makeVoice();
    expect(voice.supported).toBe(true);
  });

  it('honours a custom lang', () => {
    installSR();
    const { rec } = makeVoice({ lang: 'fr-FR' });
    expect(rec.lang).toBe('fr-FR');
  });

  it('uses default no-op callbacks that are safe to invoke', () => {
    installSR();
    const voice = new Voice(); // no callbacks supplied
    const rec = FakeSR.instances[0];
    voice.start(); // drives onstart -> onStateChange() no-op
    rec.onresult(resultEvent([interimRes('hi')])); // -> onInterim() no-op
    rec.onresult(resultEvent([finalRes('wave')])); // -> onResult() no-op
    expect(voice.supported).toBe(true); // reached here without throwing
  });
});

describe('Voice — getters', () => {
  it('listening reflects _listening once recognition starts', () => {
    installSR();
    const { voice } = makeVoice();
    expect(voice.listening).toBe(false);
    voice.start();
    expect(voice.listening).toBe(true);
  });

  it('listening stays true between auto-restarts (session active, not running)', () => {
    vi.useFakeTimers();
    installSR();
    const { voice, rec } = makeVoice();
    voice.start({ continuous: true });
    expect(voice.listening).toBe(true);
    rec.onend(); // schedules a restart; _listening false but session still active
    expect(voice.listening).toBe(true);
  });

  it('continuous reflects the requested mode', () => {
    installSR();
    const { voice } = makeVoice();
    expect(voice.continuous).toBe(false);
    voice.start({ continuous: true });
    expect(voice.continuous).toBe(true);
    voice.start({ continuous: false });
    expect(voice.continuous).toBe(false);
  });
});

describe('Voice — start() modes', () => {
  it('push-to-talk: start() defaults to non-continuous', () => {
    installSR();
    const { voice, onStateChange } = makeVoice();
    voice.start();
    expect(voice.continuous).toBe(false);
    expect(onStateChange).toHaveBeenCalledWith('listening');
  });

  it('start({continuous:true}) enters continuous mode', () => {
    installSR();
    const { voice } = makeVoice();
    voice.start({ continuous: true });
    expect(voice.continuous).toBe(true);
  });

  it('start({continuous:false}) is push-to-talk', () => {
    installSR();
    const { voice } = makeVoice();
    voice.start({ continuous: false });
    expect(voice.continuous).toBe(false);
  });
});

describe('Voice._handleResult', () => {
  it('emits interim text (trimmed) without a final', () => {
    installSR();
    const { rec, onInterim, onResult } = makeVoice();
    rec.onresult(resultEvent([interimRes('  hello there  ')]));
    expect(onInterim).toHaveBeenCalledWith('hello there');
    expect(onResult).not.toHaveBeenCalled();
  });

  it('does not emit interim when it is whitespace only', () => {
    installSR();
    const { rec, onInterim } = makeVoice();
    rec.onresult(resultEvent([interimRes('   ')]));
    expect(onInterim).not.toHaveBeenCalled();
  });

  it('emits a final result (trimmed)', () => {
    installSR();
    const { rec, onResult } = makeVoice();
    rec.onresult(resultEvent([finalRes('  wave now ')]));
    expect(onResult).toHaveBeenCalledWith('wave now');
  });

  it('ignores a whitespace-only final (returns before onResult)', () => {
    installSR();
    const { rec, onResult } = makeVoice();
    rec.onresult(resultEvent([finalRes('    ')]));
    expect(onResult).not.toHaveBeenCalled();
  });

  it('treats a result entry with no [0] alternative as empty string', () => {
    installSR();
    const { rec, onResult } = makeVoice();
    // first entry has no [0]; second is a normal final → final == 'hello'
    rec.onresult(resultEvent([{ isFinal: true }, finalRes('hello')]));
    expect(onResult).toHaveBeenCalledWith('hello');
  });

  it('handles a mix of interim and final entries in one event', () => {
    installSR();
    const { rec, onInterim, onResult } = makeVoice();
    rec.onresult(resultEvent([interimRes('go '), finalRes('home')]));
    expect(onInterim).toHaveBeenCalledWith('go');
    expect(onResult).toHaveBeenCalledWith('home');
  });

  it('debounces an identical final inside the dup window, but re-emits after it / for new text', () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    installSR();
    const { rec, onResult } = makeVoice();

    rec.onresult(resultEvent([finalRes('wave')])); // t=0 → emit
    vi.setSystemTime(500);
    rec.onresult(resultEvent([finalRes('wave')])); // dup within window → suppressed
    vi.setSystemTime(3000);
    rec.onresult(resultEvent([finalRes('wave')])); // same text, window elapsed → emit
    vi.setSystemTime(3100);
    rec.onresult(resultEvent([finalRes('jump')])); // different text → emit

    expect(onResult.mock.calls.map((c) => c[0])).toEqual(['wave', 'wave', 'jump']);
  });
});

describe('Voice._handleStart', () => {
  it("announces 'listening' only once per session", () => {
    installSR();
    const { voice, rec, onStateChange } = makeVoice();
    voice.start(); // fires onstart once
    rec.onstart(); // fire again manually — already announced
    expect(onStateChange).toHaveBeenCalledTimes(1);
    expect(onStateChange).toHaveBeenCalledWith('listening');
  });
});

describe('Voice._handleError', () => {
  it("'aborted' is swallowed (no error state)", () => {
    installSR();
    const { voice, rec, onStateChange } = makeVoice();
    voice.start();
    onStateChange.mockClear();
    rec.onerror({ error: 'aborted' });
    expect(onStateChange).not.toHaveBeenCalled();
  });

  it.each(['not-allowed', 'service-not-allowed', 'audio-capture'])(
    "fatal error '%s' ends the session with an error detail",
    (errName) => {
      installSR();
      const { voice, rec, onStateChange } = makeVoice();
      voice.start({ continuous: true });
      onStateChange.mockClear();
      rec.onerror({ error: errName });
      expect(onStateChange).toHaveBeenCalledWith('error', errName);
      expect(voice.listening).toBe(false); // _fatal cleared every flag
      expect(voice.continuous).toBe(false);
    }
  );

  it('swallows a transient error while continuous and not manually stopped', () => {
    installSR();
    const { voice, rec, onStateChange } = makeVoice();
    voice.start({ continuous: true });
    onStateChange.mockClear();
    rec.onerror({ error: 'no-speech' });
    expect(onStateChange).not.toHaveBeenCalled();
  });

  it('surfaces a transient error in push-to-talk mode', () => {
    installSR();
    const { voice, rec, onStateChange } = makeVoice();
    voice.start();
    onStateChange.mockClear();
    rec.onerror({ error: 'network' });
    expect(onStateChange).toHaveBeenCalledWith('error', 'network');
  });

  it.each([
    ['an event with no .error', {}],
    ['an undefined event', undefined],
  ])("defaults the error code to 'error' for %s", (_label, evt) => {
    installSR();
    const { voice, rec, onStateChange } = makeVoice();
    voice.start();
    onStateChange.mockClear();
    rec.onerror(evt);
    expect(onStateChange).toHaveBeenCalledWith('error', 'error');
  });
});

describe('Voice._handleEnd', () => {
  it('schedules an auto-restart in continuous mode and does not emit idle', () => {
    vi.useFakeTimers();
    installSR();
    const { voice, rec, onStateChange } = makeVoice();
    voice.start({ continuous: true });
    const startSpy = vi.spyOn(rec, 'start');
    onStateChange.mockClear();

    rec.onend(); // continuous + sessionActive → schedule restart
    expect(onStateChange).not.toHaveBeenCalledWith('idle');

    vi.advanceTimersByTime(200); // restart timer fires → begins recognition again
    expect(startSpy).toHaveBeenCalledTimes(1);
    expect(voice.listening).toBe(true);
  });

  it("emits 'idle' when a push-to-talk session ends cleanly", () => {
    installSR();
    const { voice, rec, onStateChange } = makeVoice();
    voice.start();
    onStateChange.mockClear();
    rec.onend();
    expect(onStateChange).toHaveBeenCalledWith('idle');
  });

  it('keeps the error visible (no idle) when the session ends after an error', () => {
    installSR();
    const { voice, rec, onStateChange } = makeVoice();
    voice.start(); // push-to-talk
    rec.onerror({ error: 'no-speech' }); // sets _errored, emits error
    onStateChange.mockClear();
    rec.onend(); // _errored branch → reset flag, suppress idle
    expect(onStateChange).not.toHaveBeenCalled();
  });
});

describe('Voice.stop()', () => {
  it("stops a running recognizer (onend emits 'idle')", () => {
    installSR();
    const { voice, rec, onStateChange } = makeVoice();
    voice.start();
    onStateChange.mockClear();
    const stopSpy = vi.spyOn(rec, 'stop');
    voice.stop();
    expect(stopSpy).toHaveBeenCalledTimes(1);
    expect(onStateChange).toHaveBeenCalledWith('idle');
  });

  it("emits 'idle' itself when stopped between restarts (not actively running)", () => {
    vi.useFakeTimers();
    installSR();
    const { voice, rec, onStateChange } = makeVoice();
    voice.start({ continuous: true });
    rec.onend(); // now between restarts: _listening false, timer pending
    onStateChange.mockClear();
    voice.stop(); // not listening → emits idle, clears the pending restart
    expect(onStateChange).toHaveBeenCalledWith('idle');
    vi.advanceTimersByTime(500); // proves the restart was cancelled
    expect(voice.listening).toBe(false);
  });

  it('suppresses idle when stopped while an error is showing and not running', () => {
    installSR();
    const { voice, rec, onStateChange } = makeVoice();
    voice.start(); // push-to-talk
    rec.onerror({ error: 'no-speech' }); // _errored true, _listening false
    onStateChange.mockClear();
    voice.stop(); // not listening + errored → suppress idle
    expect(onStateChange).not.toHaveBeenCalled();
  });
});

describe('Voice.toggle()', () => {
  it('starts a continuous session when idle', () => {
    installSR();
    const { voice, onStateChange } = makeVoice();
    voice.toggle();
    expect(voice.listening).toBe(true);
    expect(voice.continuous).toBe(true);
    expect(onStateChange).toHaveBeenCalledWith('listening');
  });

  it('stops an active session', () => {
    installSR();
    const { voice, rec, onStateChange } = makeVoice();
    voice.toggle(); // start
    onStateChange.mockClear();
    const stopSpy = vi.spyOn(rec, 'stop');
    voice.toggle(); // stop
    expect(stopSpy).toHaveBeenCalled();
    expect(onStateChange).toHaveBeenCalledWith('idle');
  });
});

describe('Voice._beginRecognition', () => {
  it('does nothing if already actively listening', () => {
    installSR();
    const { voice, rec } = makeVoice();
    voice.start(); // listening now
    const startSpy = vi.spyOn(rec, 'start');
    voice.start(); // _beginRecognition early-returns (already listening)
    expect(startSpy).not.toHaveBeenCalled();
  });

  it('reschedules when rec.start throws in continuous mode', () => {
    vi.useFakeTimers();
    installSR();
    const { voice, onStateChange } = makeVoice();
    FakeSR.throwOnStart = true;
    voice.start({ continuous: true }); // throws → schedules restart
    expect(onStateChange).not.toHaveBeenCalled();

    FakeSR.throwOnStart = false;
    vi.advanceTimersByTime(200); // restart succeeds
    expect(voice.listening).toBe(true);
    expect(onStateChange).toHaveBeenCalledWith('listening');
  });

  it('does not reschedule when rec.start throws in push-to-talk mode', () => {
    vi.useFakeTimers();
    installSR();
    const { voice, rec, onStateChange } = makeVoice();
    FakeSR.throwOnStart = true;
    const startSpy = vi.spyOn(rec, 'start');
    voice.start(); // throws, no restart scheduled (not continuous)
    expect(startSpy).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1000);
    expect(startSpy).toHaveBeenCalledTimes(1);
    expect(onStateChange).not.toHaveBeenCalled();
  });
});

describe('Voice._scheduleRestart timer guard', () => {
  it('aborts the restart if continuous was turned off before it fired', () => {
    vi.useFakeTimers();
    installSR();
    const { voice, rec } = makeVoice();
    voice.start({ continuous: true });
    rec.onend(); // schedule restart
    const startSpy = vi.spyOn(rec, 'start');
    voice._wantContinuous = false; // simulate a state change before the timer fires
    vi.advanceTimersByTime(200);
    expect(startSpy).not.toHaveBeenCalled();
  });

  it('aborts the restart if a manual stop was requested before it fired', () => {
    vi.useFakeTimers();
    installSR();
    const { voice, rec } = makeVoice();
    voice.start({ continuous: true });
    rec.onend(); // schedule restart
    const startSpy = vi.spyOn(rec, 'start');
    voice._manualStop = true; // wantContinuous still true, but a stop is pending
    vi.advanceTimersByTime(200);
    expect(startSpy).not.toHaveBeenCalled();
  });
});

describe('Voice._safeStop', () => {
  it('swallows an error thrown by rec.stop()', () => {
    installSR();
    const { voice, rec } = makeVoice();
    voice.start();
    vi.spyOn(rec, 'stop').mockImplementation(() => {
      throw new Error('engine busy');
    });
    expect(() => voice.stop()).not.toThrow();
  });
});
