// =============================================================================
// input/InputManager.js  —  unified command input  [SCAFFOLD — functional stub]
// =============================================================================
// One place that turns ALL input sources into a single stream of natural-language
// commands, delivered via onCommand(text, meta). main.js wires the rest of the app
// to THIS, so a follow-up "input worker" can add VR controller / in-headset
// keyboard input by editing ONLY this file (search "TODO(input)") — no main.js edit.
//
// What is REAL here (PC path works today):
//   * voice  — wraps the existing Web Speech wrapper (src/voice/Voice.js)
//   * text   — submitText() from the HUD text box
//
// VR additions (this worker — search "VR"):
//   * VR controllers / in-headset UI route quick commands + free text through here
//     via submitCommand(text, source), so they are indistinguishable from
//     voice/text downstream (main.js already listens to onCommand).
//   * An in-headset TEXT-ENTRY affordance (a focusable <input> in a dom-overlay
//     container) lets the Quest system keyboard type free-text commands in MR.
//
// INTERFACE (locked — main.js depends on these names/signatures):
//   new InputManager({ onCommand, onInterim?, onVoiceStateChange?, lang? })
//   startVoice()                 -> begin continuous listening
//   stopVoice()                  -> stop listening
//   toggleVoice()                -> convenience toggle (used by the mic button)
//   submitText(text)             -> submit a typed/extern command
//   get voiceSupported           -> boolean
//   get voiceListening           -> boolean
//   get voice                    -> the underlying Voice instance (advanced use)
//   --- VR (added) ---
//   submitCommand(text, source)  -> emit a command from any source (controller/keyboard)
//   openTextEntry() / closeTextEntry()  -> show/hide the in-headset text field
//   get textEntryElement         -> the dom-overlay container (for the AR session)
// =============================================================================

import { Voice } from '../voice/Voice.js';

export class InputManager {
  /**
   * @param {{
   *   onCommand: (text:string, meta:{source:string}) => void,
   *   onInterim?: (text:string) => void,
   *   onVoiceStateChange?: (state:'listening'|'idle'|'error', detail?:string) => void,
   *   lang?: string,
   * }} opts
   */
  constructor({ onCommand, onInterim, onVoiceStateChange, lang } = {}) {
    this._onCommand = typeof onCommand === 'function' ? onCommand : () => {};
    this._onInterim = typeof onInterim === 'function' ? onInterim : () => {};
    this._onVoiceStateChange =
      typeof onVoiceStateChange === 'function' ? onVoiceStateChange : () => {};

    // Voice source (Web Speech). Safe everywhere: Voice reports supported=false
    // when the API is missing (e.g. non-Chrome, or no window), and no-ops.
    this._voice = new Voice({
      lang,
      onResult: (text) => this._emit(text, 'voice'),
      onInterim: (text) => this._onInterim(text),
      onStateChange: (state, detail) => this._onVoiceStateChange(state, detail),
    });

    // VR: lazily-built in-headset text-entry overlay (a focusable <input>). For an
    // immersive-ar session XRManager uses document.body as the dom-overlay root, so
    // this element — appended to the body — is composited over passthrough and a tap
    // brings up the Quest system keyboard. In immersive-vr the page DOM isn't
    // reachable, so XRManager uses the in-VR 3D keyboard instead (see XRMenu).
    this._textEl = null;
    this._textInput = null;
  }

  // --- VR command sink -------------------------------------------------------
  /**
   * Emit a command from a VR source (controller quick-command or in-headset
   * keyboard). Identical to voice/text downstream — it flows through onCommand.
   * @param {string} text
   * @param {'controller'|'keyboard'|string} [source]
   */
  submitCommand(text, source = 'controller') {
    this._emit(text, source);
  }

  // --- VR in-headset text entry (dom-overlay) --------------------------------
  /** The dom-overlay container (built lazily). Null when there is no DOM. */
  get textEntryElement() {
    return this._ensureTextEntry();
  }

  /** Show + focus the in-headset text field (brings up the Quest keyboard in AR). */
  openTextEntry() {
    const el = this._ensureTextEntry();
    if (!el) return;
    el.style.display = 'grid';
    // Focus on the next tick so the element is laid out before the keyboard opens.
    setTimeout(() => {
      try {
        this._textInput.focus();
        this._textInput.select();
      } catch {
        /* ignore */
      }
    }, 0);
  }

  /** Hide the in-headset text field without submitting. */
  closeTextEntry() {
    if (this._textEl) this._textEl.style.display = 'none';
    if (this._textInput) this._textInput.blur();
  }

  _ensureTextEntry() {
    if (this._textEl || typeof document === 'undefined') return this._textEl;

    const wrap = document.createElement('div');
    wrap.className = 'slx-xr-textentry';
    wrap.style.cssText = [
      'display:none',
      'position:fixed',
      'left:50%',
      'top:18%',
      'transform:translateX(-50%)',
      'z-index:2147483646',
      'gap:10px',
      'grid-auto-flow:column',
      'align-items:center',
      'padding:14px 16px',
      'border-radius:18px',
      'background:rgba(13,16,26,0.92)',
      'border:1px solid rgba(255,255,255,0.16)',
      'box-shadow:0 18px 60px rgba(0,0,0,0.55)',
      'backdrop-filter:blur(16px)',
      '-webkit-backdrop-filter:blur(16px)',
    ].join(';');

    const input = document.createElement('input');
    input.type = 'text';
    input.placeholder = 'Type a command…';
    input.setAttribute('aria-label', 'Type a command for the man');
    input.style.cssText = [
      'width:min(60vw, 520px)',
      'border:none',
      'outline:none',
      'background:rgba(255,255,255,0.06)',
      'color:#eef0f6',
      'font:600 18px ui-sans-serif,system-ui,-apple-system,sans-serif',
      'padding:12px 14px',
      'border-radius:12px',
    ].join(';');

    const send = document.createElement('button');
    send.type = 'button';
    send.textContent = 'Send';
    send.style.cssText = [
      'border:none',
      'cursor:pointer',
      'color:#fff',
      'font:700 16px ui-sans-serif,system-ui,-apple-system,sans-serif',
      'padding:12px 18px',
      'border-radius:12px',
      'background:linear-gradient(135deg,#7c6cff,#b06cff)',
    ].join(';');

    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.textContent = 'Close';
    cancel.style.cssText = [
      'border:1px solid rgba(255,255,255,0.16)',
      'cursor:pointer',
      'color:#eef0f6',
      'font:600 16px ui-sans-serif,system-ui,-apple-system,sans-serif',
      'padding:12px 16px',
      'border-radius:12px',
      'background:rgba(255,255,255,0.06)',
    ].join(';');

    const submit = () => {
      const text = input.value.trim();
      input.value = '';
      this.closeTextEntry();
      if (text) this._emit(text, 'keyboard');
    };

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        submit();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        this.closeTextEntry();
      }
    });
    send.addEventListener('click', submit);
    cancel.addEventListener('click', () => this.closeTextEntry());

    wrap.appendChild(input);
    wrap.appendChild(send);
    wrap.appendChild(cancel);
    document.body.appendChild(wrap);

    this._textEl = wrap;
    this._textInput = input;
    return wrap;
  }

  // --- the single command sink ----------------------------------------------
  /** Normalize + dispatch a command from any source. */
  _emit(text, source) {
    const cmd = String(text == null ? '' : text).trim();
    if (!cmd) return;
    this._onCommand(cmd, { source });
  }

  // --- voice -----------------------------------------------------------------
  /** Begin a continuous listening session (auto-restarts until stopped). */
  startVoice() {
    this._voice.start({ continuous: true });
  }

  /** End the listening session. */
  stopVoice() {
    this._voice.stop();
  }

  /** Toggle listening on/off (what the mic button calls). */
  toggleVoice() {
    this._voice.toggle();
  }

  // --- text / external -------------------------------------------------------
  /** Submit a typed (or otherwise externally-sourced) command. */
  submitText(text) {
    this._emit(text, 'text');
  }

  // --- getters ---------------------------------------------------------------
  /** True when speech recognition is available in this environment. */
  get voiceSupported() {
    return this._voice.supported;
  }

  /** True while a listening session is active. */
  get voiceListening() {
    return this._voice.listening;
  }

  /** The underlying Voice instance (for advanced wiring; prefer the methods above). */
  get voice() {
    return this._voice;
  }
}
