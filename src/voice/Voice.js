// =============================================================================
// Voice.js  —  robust wrapper around the Web Speech API (SpeechRecognition).
// =============================================================================
// Contract (unchanged):
//   new Voice({ onResult, onInterim, onStateChange })
//     .start()  .stop()  .toggle()
//     get listening   get supported
//
// onStateChange(state, detail) where state is 'listening' | 'idle' | 'error'.
//
// Two listening styles share the same recognizer:
//   • Push-to-talk  — start({ continuous:false }) (the default for start()):
//                     listens for ONE utterance, fires onResult, then goes idle.
//   • Continuous    — toggle() / start({ continuous:true }): keeps listening,
//                     auto-restarting on each natural end until stop()/toggle().
//
// Robustness:
//   • Uses webkitSpeechRecognition || SpeechRecognition; supported=false if neither.
//   • Never throws to callers; all engine calls are guarded.
//   • Distinguishes fatal errors (mic permission / hardware) from transient ones
//     ('no-speech', 'network', …). In continuous mode transient errors are
//     swallowed so the session survives; fatal errors end it with a clear detail.
//   • Debounces duplicate final results (the engine can repeat a phrase across a
//     restart boundary).
//   • Avoids state flicker: emits 'listening' once per session and 'idle' only
//     when the session truly ends (not between auto-restarts).
// =============================================================================

const RESTART_DELAY_MS = 200; // small settle time before auto-restarting
const DUP_WINDOW_MS = 1500; // window in which an identical final is treated as a dupe
const FATAL_ERRORS = new Set(['not-allowed', 'service-not-allowed', 'audio-capture']);

export class Voice {
  constructor({ onResult, onInterim, onStateChange, lang } = {}) {
    this.onResult = onResult || (() => {});
    this.onInterim = onInterim || (() => {});
    this.onStateChange = onStateChange || (() => {});

    const SR =
      typeof window !== 'undefined' &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);

    this._supported = !!SR;
    this._rec = null;

    // State machine flags.
    this._listening = false; // recognizer is actively running right now
    this._sessionActive = false; // a logical listening session is in progress
    this._wantContinuous = false; // user wants to keep listening across ends
    this._manualStop = false; // stop()/toggle() requested an end
    this._announced = false; // already emitted 'listening' for this session
    this._errored = false; // an error state is currently shown; suppress next idle
    this._restartTimer = null;

    // Duplicate-final debounce.
    this._lastFinal = '';
    this._lastFinalAt = 0;

    if (!this._supported) return;

    const rec = new SR();
    rec.lang = lang || 'en-US';
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    // We manage continuity ourselves (restart on end) rather than relying on the
    // engine's native `continuous`, which behaves inconsistently across builds.
    rec.continuous = false;

    rec.onresult = (event) => this._handleResult(event);
    rec.onstart = () => this._handleStart();
    rec.onerror = (event) => this._handleError(event);
    rec.onend = () => this._handleEnd();

    this._rec = rec;
  }

  // --- getters ---------------------------------------------------------------

  /** True while a listening session is active (including brief restart gaps). */
  get listening() {
    return this._listening || this._sessionActive;
  }

  get supported() {
    return this._supported;
  }

  /** True when in continuous (auto-restarting) mode. */
  get continuous() {
    return this._wantContinuous;
  }

  // --- public controls -------------------------------------------------------

  /**
   * Begin a listening session.
   * @param {{continuous?: boolean}} [opts] continuous=true keeps listening until
   *        stop()/toggle(); the default (false) is push-to-talk (one utterance).
   */
  start(opts = {}) {
    if (!this._supported) return;
    const continuous = !!opts.continuous;

    this._manualStop = false;
    this._errored = false;
    this._wantContinuous = continuous;
    this._sessionActive = true;
    this._beginRecognition();
  }

  /** End the current session and prevent any auto-restart. */
  stop() {
    if (!this._supported) return;

    this._manualStop = true;
    this._wantContinuous = false;
    this._sessionActive = false;
    this._clearRestart();

    if (this._listening) {
      this._safeStop();
      // onend will fire and emit 'idle'.
    } else {
      // Not actively running (e.g. between restarts): emit idle ourselves.
      this._announced = false;
      if (this._errored) this._errored = false;
      else this.onStateChange('idle');
    }
  }

  /** Mic-button behaviour: toggle a continuous listening session on/off. */
  toggle() {
    if (!this._supported) return;
    if (this.listening) this.stop();
    else this.start({ continuous: true });
  }

  // --- engine event handlers -------------------------------------------------

  _handleResult(event) {
    let interim = '';
    let final = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const res = event.results[i];
      const transcript = res[0] ? res[0].transcript : '';
      if (res.isFinal) final += transcript;
      else interim += transcript;
    }

    interim = interim.trim();
    if (interim) this.onInterim(interim);

    final = final.trim();
    if (!final) return;

    const now = Date.now();
    const norm = final.toLowerCase();
    if (norm === this._lastFinal && now - this._lastFinalAt < DUP_WINDOW_MS) {
      return; // debounce a repeated final result
    }
    this._lastFinal = norm;
    this._lastFinalAt = now;
    this.onResult(final);
  }

  _handleStart() {
    this._listening = true;
    if (!this._announced) {
      this._announced = true;
      this.onStateChange('listening');
    }
  }

  _handleError(event) {
    const err = (event && event.error) || 'error';
    this._listening = false;

    // 'aborted' is what stop() triggers; let onend resolve to idle.
    if (err === 'aborted') return;

    if (FATAL_ERRORS.has(err)) {
      this._fatal(err);
      return;
    }

    // Transient error (no-speech, network, …). Keep continuous sessions alive
    // (onend will restart); for push-to-talk surface it so the user gets feedback.
    if (this._wantContinuous && !this._manualStop) return;
    this._errored = true;
    this.onStateChange('error', err);
  }

  _handleEnd() {
    this._listening = false;

    if (this._wantContinuous && !this._manualStop && this._sessionActive) {
      this._scheduleRestart();
      return;
    }

    this._sessionActive = false;
    this._announced = false;
    if (this._errored) {
      this._errored = false; // keep the error visible instead of resetting to idle
      return;
    }
    this.onStateChange('idle');
  }

  // --- internals -------------------------------------------------------------

  _beginRecognition() {
    if (this._listening) return;
    try {
      this._rec.start();
    } catch {
      // start() throws if called while the engine is still starting/stopping.
      // If we still want to listen, retry shortly.
      if (this._wantContinuous && !this._manualStop) this._scheduleRestart();
    }
  }

  _scheduleRestart() {
    this._clearRestart();
    this._restartTimer = setTimeout(() => {
      this._restartTimer = null;
      if (!this._wantContinuous || this._manualStop) return;
      this._beginRecognition();
    }, RESTART_DELAY_MS);
  }

  _clearRestart() {
    if (this._restartTimer) {
      clearTimeout(this._restartTimer);
      this._restartTimer = null;
    }
  }

  _safeStop() {
    try {
      this._rec.stop();
    } catch {
      /* ignore */
    }
  }

  _fatal(err) {
    this._wantContinuous = false;
    this._manualStop = true;
    this._sessionActive = false;
    this._listening = false;
    this._announced = false;
    this._errored = true;
    this._clearRestart();
    this.onStateChange('error', err);
  }
}
