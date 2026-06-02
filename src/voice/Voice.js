// =============================================================================
// Voice.js  —  thin wrapper around the Web Speech API (SpeechRecognition).
// =============================================================================
// Contract:
//   new Voice({ onResult, onInterim, onStateChange })
//     .start() .stop() .toggle()
//     get listening  get supported
//
// Push-to-talk style: each start() listens for ONE utterance, fires
// onResult(finalText), then stops. Phase 1 (voice/ui agent) may add a continuous
// mode, language selection, wake word, etc. Web Speech requires Chrome.
// =============================================================================

export class Voice {
  constructor({ onResult, onInterim, onStateChange } = {}) {
    this.onResult = onResult || (() => {});
    this.onInterim = onInterim || (() => {});
    this.onStateChange = onStateChange || (() => {});

    const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
    this._supported = !!SR;
    this._listening = false;
    this._rec = null;

    if (this._supported) {
      const rec = new SR();
      rec.lang = 'en-US';
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 1;

      rec.onresult = (event) => {
        let interim = '';
        let final = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          if (res.isFinal) final += res[0].transcript;
          else interim += res[0].transcript;
        }
        if (interim) this.onInterim(interim);
        if (final) this.onResult(final.trim());
      };

      rec.onstart = () => {
        this._listening = true;
        this.onStateChange('listening');
      };
      rec.onerror = (e) => {
        this._listening = false;
        this.onStateChange('error', e?.error);
      };
      rec.onend = () => {
        this._listening = false;
        this.onStateChange('idle');
      };

      this._rec = rec;
    }
  }

  get listening() {
    return this._listening;
  }

  get supported() {
    return this._supported;
  }

  start() {
    if (!this._supported || this._listening) return;
    try {
      this._rec.start();
    } catch {
      // start() throws if called while already starting; ignore.
    }
  }

  stop() {
    if (!this._supported || !this._listening) return;
    try {
      this._rec.stop();
    } catch {
      /* ignore */
    }
  }

  toggle() {
    if (this._listening) this.stop();
    else this.start();
  }
}
