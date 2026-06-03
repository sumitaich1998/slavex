// =============================================================================
// Hud.js  —  the on-screen overlay: a modern, glassy control surface.
// =============================================================================
// Contract (kept stable):
//   new Hud({ onMicToggle, onSelectBody, onSubmit })
//     .setTranscript(text, isInterim)
//     .setStatus(text)
//     .setThinking(bool)
//     .addLog(role, text)        // role: 'you' | 'man' | 'sys'
//     .setMicActive(bool)
//     .setBodyOptions(list, active)   // e.g. (['mannequin','human'], 'mannequin')
//     .setActiveBody(which)           // 'mannequin' | 'human'
//
// Constructor options:
//   onMicToggle()        — mic button pressed (toggles continuous listening)
//   onSelectBody(which)  — body segmented control changed
//   onSubmit(text)       — text command submitted (Enter / Send)
//
// Everything is injected DOM + a single <style> block; no external deps.
// =============================================================================

const STYLE_ID = 'slavex-hud-style';

const BODY_LABELS = {
  mannequin: { label: 'Mannequin', sub: 'precise' },
  human: { label: 'Realistic human', sub: '' },
};

const EXAMPLES = [
  'raise your right arm',
  'point your left index finger down',
  'wave',
  'sit down',
  'walk to the kitchen and wave',
  'T-pose',
];

const CSS = `
.slx-hud {
  position: fixed;
  inset: 0;
  z-index: 10;
  pointer-events: none;
  color: #eef0f6;
  font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  --slx-glass: rgba(17, 20, 31, 0.62);
  --slx-glass-strong: rgba(13, 16, 26, 0.82);
  --slx-border: rgba(255, 255, 255, 0.10);
  --slx-border-soft: rgba(255, 255, 255, 0.06);
  --slx-accent: #7c6cff;
  --slx-accent-2: #b06cff;
  --slx-you: #6fd3ff;
  --slx-man: #ffcf7a;
  --slx-sys: #9aa3b5;
  --slx-live: #ff476f;
  -webkit-font-smoothing: antialiased;
}

/* Re-enable interaction only on the actual controls. */
.slx-hud button,
.slx-hud input,
.slx-hud .slx-log,
.slx-hud .slx-help,
.slx-hud .slx-seg,
.slx-hud .slx-inputrow,
.slx-hud .slx-transcript { pointer-events: auto; }

.slx-hud button { font: inherit; color: inherit; }
.slx-hud :focus-visible {
  outline: 2px solid var(--slx-accent);
  outline-offset: 2px;
  border-radius: 12px;
}

/* ---- top bar ------------------------------------------------------------- */
.slx-topbar {
  position: absolute;
  top: max(14px, env(safe-area-inset-top));
  left: 16px;
  right: 16px;
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.slx-brand {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 700;
  letter-spacing: 0.02em;
  font-size: 15px;
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.5);
}
.slx-brand-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--slx-accent), var(--slx-accent-2));
  box-shadow: 0 0 12px rgba(124, 108, 255, 0.8);
}
.slx-spacer { flex: 1 1 auto; }

/* ---- segmented body selector -------------------------------------------- */
.slx-seg {
  position: relative;
  display: inline-grid;
  grid-template-columns: 1fr 1fr;
  align-items: stretch;
  padding: 4px;
  border-radius: 999px;
  background: var(--slx-glass);
  border: 1px solid var(--slx-border);
  backdrop-filter: blur(14px) saturate(140%);
  -webkit-backdrop-filter: blur(14px) saturate(140%);
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.35);
}
.slx-seg-thumb {
  position: absolute;
  top: 4px;
  bottom: 4px;
  left: 4px;
  width: calc(50% - 4px);
  border-radius: 999px;
  background: linear-gradient(135deg, var(--slx-accent), var(--slx-accent-2));
  box-shadow: 0 6px 18px rgba(124, 108, 255, 0.45);
  transition: transform 0.28s cubic-bezier(0.2, 0.7, 0.2, 1);
  will-change: transform;
}
.slx-seg[data-active="human"] .slx-seg-thumb { transform: translateX(100%); }
.slx-seg-btn {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: baseline;
  justify-content: center;
  gap: 6px;
  padding: 7px 16px;
  border: none;
  background: transparent;
  cursor: pointer;
  white-space: nowrap;
  border-radius: 999px;
  color: rgba(238, 240, 246, 0.66);
  font-size: 13px;
  font-weight: 600;
  transition: color 0.2s ease;
}
.slx-seg-btn[aria-pressed="true"] { color: #fff; }
.slx-seg-btn:hover:not([disabled]) { color: #fff; }
.slx-seg-btn[disabled] { color: rgba(238, 240, 246, 0.3); cursor: not-allowed; }
.slx-seg-sub {
  font-size: 11px;
  font-weight: 600;
  opacity: 0.75;
}
.slx-seg-sub:empty { display: none; }

.slx-iconbtn {
  width: 38px;
  height: 38px;
  flex: 0 0 auto;
  border-radius: 50%;
  border: 1px solid var(--slx-border);
  background: var(--slx-glass);
  backdrop-filter: blur(14px) saturate(140%);
  -webkit-backdrop-filter: blur(14px) saturate(140%);
  cursor: pointer;
  font-size: 17px;
  font-weight: 700;
  line-height: 1;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.3);
  transition: transform 0.12s ease, background 0.2s ease;
}
.slx-iconbtn:hover { transform: translateY(-1px); background: var(--slx-glass-strong); }

/* ---- help panel ---------------------------------------------------------- */
.slx-help {
  position: absolute;
  top: calc(max(14px, env(safe-area-inset-top)) + 50px);
  right: 16px;
  width: min(320px, calc(100vw - 32px));
  padding: 16px 18px;
  border-radius: 18px;
  background: var(--slx-glass-strong);
  border: 1px solid var(--slx-border);
  backdrop-filter: blur(18px) saturate(150%);
  -webkit-backdrop-filter: blur(18px) saturate(150%);
  box-shadow: 0 18px 50px rgba(0, 0, 0, 0.5);
  transform-origin: top right;
  transition: opacity 0.2s ease, transform 0.2s ease;
}
.slx-help[hidden] {
  display: block;
  opacity: 0;
  transform: scale(0.96) translateY(-6px);
  pointer-events: none;
}
.slx-help h2 {
  margin: 0 0 10px;
  font-size: 13px;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: rgba(238, 240, 246, 0.6);
}
.slx-examples { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
.slx-example {
  width: 100%;
  text-align: left;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid var(--slx-border-soft);
  background: rgba(255, 255, 255, 0.03);
  color: #eef0f6;
  font-size: 13px;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease, transform 0.1s ease;
}
.slx-example:hover { background: rgba(124, 108, 255, 0.16); border-color: rgba(124, 108, 255, 0.5); transform: translateX(2px); }
.slx-help-note { margin: 12px 0 0; font-size: 12px; line-height: 1.5; color: rgba(238, 240, 246, 0.6); }
.slx-help-note b { color: #eef0f6; }

/* ---- command log --------------------------------------------------------- */
.slx-log {
  position: absolute;
  left: 16px;
  bottom: max(120px, calc(120px + env(safe-area-inset-bottom)));
  width: min(360px, 34vw);
  max-height: 38vh;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border-radius: 16px;
  background: var(--slx-glass);
  border: 1px solid var(--slx-border-soft);
  backdrop-filter: blur(14px) saturate(140%);
  -webkit-backdrop-filter: blur(14px) saturate(140%);
  box-shadow: 0 14px 40px rgba(0, 0, 0, 0.4);
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.2) transparent;
}
.slx-log:empty { display: none; }
.slx-log::-webkit-scrollbar { width: 8px; }
.slx-log::-webkit-scrollbar-thumb { background: rgba(255, 255, 255, 0.16); border-radius: 8px; }
.slx-msg {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px;
  border-radius: 12px;
  border-left: 3px solid transparent;
  background: rgba(255, 255, 255, 0.035);
  animation: slx-in 0.22s ease;
}
@keyframes slx-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
.slx-msg-who { font-size: 10.5px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; opacity: 0.85; }
.slx-msg-text { font-size: 13.5px; line-height: 1.4; word-wrap: break-word; overflow-wrap: anywhere; }
.slx-msg.you { border-left-color: var(--slx-you); }
.slx-msg.you .slx-msg-who { color: var(--slx-you); }
.slx-msg.man { border-left-color: var(--slx-man); }
.slx-msg.man .slx-msg-who { color: var(--slx-man); }
.slx-msg.sys { border-left-color: var(--slx-sys); }
.slx-msg.sys .slx-msg-who { color: var(--slx-sys); }
.slx-msg.sys .slx-msg-text { opacity: 0.8; font-size: 12.5px; }

/* ---- bottom dock --------------------------------------------------------- */
.slx-dock {
  position: absolute;
  left: 50%;
  bottom: max(16px, env(safe-area-inset-bottom));
  transform: translateX(-50%);
  width: min(640px, calc(100vw - 32px));
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 10px;
}

.slx-transcript {
  align-self: center;
  max-width: 100%;
  padding: 10px 16px;
  border-radius: 16px 16px 16px 4px;
  background: var(--slx-glass-strong);
  border: 1px solid var(--slx-border);
  backdrop-filter: blur(16px) saturate(150%);
  -webkit-backdrop-filter: blur(16px) saturate(150%);
  box-shadow: 0 12px 36px rgba(0, 0, 0, 0.4);
  font-size: 16px;
  line-height: 1.4;
  overflow: hidden;
  transition: opacity 0.2s ease, max-height 0.25s ease, padding 0.2s ease, margin 0.2s ease;
  max-height: 160px;
}
.slx-transcript.interim { opacity: 0.7; font-style: italic; }
.slx-transcript[data-empty="true"] {
  opacity: 0;
  max-height: 0;
  padding-top: 0;
  padding-bottom: 0;
  margin: -5px 0;
  border-width: 0;
}

.slx-thinking {
  align-self: center;
  display: none;
  align-items: center;
  gap: 10px;
  padding: 9px 16px;
  border-radius: 999px;
  background: linear-gradient(135deg, rgba(124, 108, 255, 0.22), rgba(176, 108, 255, 0.16));
  border: 1px solid rgba(124, 108, 255, 0.4);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  box-shadow: 0 10px 30px rgba(60, 40, 140, 0.35);
  font-size: 13.5px;
}
.slx-thinking.on { display: inline-flex; animation: slx-rise 0.25s ease; }
@keyframes slx-rise { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
.slx-spinner {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: 2px solid rgba(255, 255, 255, 0.25);
  border-top-color: #fff;
  animation: slx-spin 0.8s linear infinite;
  flex: 0 0 auto;
}
@keyframes slx-spin { to { transform: rotate(360deg); } }
.slx-think-text { opacity: 0.95; }
.slx-think-time {
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  color: #fff;
  background: rgba(0, 0, 0, 0.25);
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 12.5px;
  min-width: 34px;
  text-align: center;
}

.slx-inputrow {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px;
  border-radius: 999px;
  background: var(--slx-glass-strong);
  border: 1px solid var(--slx-border);
  backdrop-filter: blur(16px) saturate(150%);
  -webkit-backdrop-filter: blur(16px) saturate(150%);
  box-shadow: 0 16px 44px rgba(0, 0, 0, 0.5);
}

.slx-mic {
  position: relative;
  width: 56px;
  height: 56px;
  flex: 0 0 auto;
  border-radius: 50%;
  border: none;
  cursor: pointer;
  display: grid;
  place-items: center;
  color: #fff;
  background: linear-gradient(135deg, var(--slx-accent), var(--slx-accent-2));
  box-shadow: 0 8px 22px rgba(124, 108, 255, 0.5);
  transition: transform 0.12s ease, box-shadow 0.2s ease, background 0.2s ease;
}
.slx-mic:hover { transform: scale(1.06); }
.slx-mic:active { transform: scale(0.97); }
.slx-mic.live {
  background: linear-gradient(135deg, var(--slx-live), #ff7aa0);
  animation: slx-pulse 1.3s ease-in-out infinite;
}
@keyframes slx-pulse {
  0%, 100% { box-shadow: 0 0 0 0 rgba(255, 71, 111, 0.55), 0 8px 22px rgba(255, 71, 111, 0.4); }
  50% { box-shadow: 0 0 0 14px rgba(255, 71, 111, 0), 0 8px 22px rgba(255, 71, 111, 0.4); }
}
.slx-mic svg { width: 24px; height: 24px; display: block; }

.slx-input {
  flex: 1 1 auto;
  min-width: 0;
  border: none;
  background: transparent;
  color: #eef0f6;
  font-size: 15px;
  padding: 10px 6px;
  outline: none;
}
.slx-input::placeholder { color: rgba(238, 240, 246, 0.42); }

.slx-send {
  flex: 0 0 auto;
  padding: 10px 18px;
  border-radius: 999px;
  border: none;
  cursor: pointer;
  font-weight: 700;
  font-size: 14px;
  color: #fff;
  background: rgba(255, 255, 255, 0.10);
  border: 1px solid var(--slx-border);
  transition: background 0.18s ease, transform 0.1s ease;
}
.slx-send:hover { background: rgba(124, 108, 255, 0.35); }
.slx-send:active { transform: scale(0.97); }

.slx-status {
  align-self: center;
  font-size: 12px;
  letter-spacing: 0.02em;
  color: rgba(238, 240, 246, 0.62);
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.6);
  max-width: 100%;
  text-align: center;
}
.slx-status.error { color: #ff9bb0; }

/* ---- responsive ---------------------------------------------------------- */
@media (max-width: 760px) {
  .slx-seg-sub { display: none; }
  .slx-log {
    left: 12px;
    right: 12px;
    width: auto;
    bottom: auto;
    top: calc(max(14px, env(safe-area-inset-top)) + 96px);
    max-height: 26vh;
  }
  .slx-dock { width: calc(100vw - 24px); }
  .slx-send { padding: 10px 14px; }
}
@media (prefers-reduced-motion: reduce) {
  .slx-hud *, .slx-hud *::before, .slx-hud *::after {
    animation-duration: 0.001ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.001ms !important;
  }
}
`;

const MIC_SVG = `
<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <rect x="9" y="3" width="6" height="11" rx="3"></rect>
  <path d="M5 11a7 7 0 0 0 14 0"></path>
  <line x1="12" y1="18" x2="12" y2="21.5"></line>
  <line x1="8" y1="21.5" x2="16" y2="21.5"></line>
</svg>`;

export class Hud {
  constructor({ onMicToggle, onSelectBody, onSubmit } = {}) {
    this.onMicToggle = onMicToggle || (() => {});
    this.onSelectBody = onSelectBody || (() => {});
    this.onSubmit = onSubmit || (() => {});

    this._thinkTimer = null;
    this._thinkStart = 0;
    this._available = new Set(['mannequin']); // human revealed once usable

    if (!document.getElementById(STYLE_ID)) {
      const style = document.createElement('style');
      style.id = STYLE_ID;
      style.textContent = CSS;
      document.head.appendChild(style);
    }

    const root = document.createElement('div');
    root.className = 'slx-hud';
    root.innerHTML = `
      <header class="slx-topbar">
        <div class="slx-brand"><span class="slx-brand-dot"></span> slavex</div>
        <div class="slx-spacer"></div>
        <div class="slx-seg" role="group" aria-label="Body model" data-active="mannequin">
          <span class="slx-seg-thumb" aria-hidden="true"></span>
          <button class="slx-seg-btn" type="button" data-body="mannequin" aria-pressed="true">
            <span class="slx-seg-main">Mannequin</span><span class="slx-seg-sub">precise</span>
          </button>
          <button class="slx-seg-btn" type="button" data-body="human" aria-pressed="false">
            <span class="slx-seg-main">Realistic human</span><span class="slx-seg-sub"></span>
          </button>
        </div>
        <button class="slx-iconbtn slx-help-btn" type="button" aria-label="Show example commands and help" aria-expanded="false">?</button>
      </header>

      <aside class="slx-help" role="region" aria-label="Example commands" aria-hidden="true" hidden>
        <h2>Try saying or typing</h2>
        <ul class="slx-examples"></ul>
        <p class="slx-help-note"><b>Chrome</b> is recommended for voice input. The text box below always works as a fallback.</p>
      </aside>

      <section class="slx-log" aria-label="Command history" aria-live="polite"></section>

      <div class="slx-dock">
        <div class="slx-transcript" data-empty="true" aria-live="polite"></div>
        <div class="slx-thinking" role="status" aria-live="polite">
          <span class="slx-spinner" aria-hidden="true"></span>
          <span class="slx-think-text">Thinking…</span>
          <span class="slx-think-time">0s</span>
        </div>
        <form class="slx-inputrow" autocomplete="off">
          <button class="slx-mic" type="button" aria-label="Toggle microphone" aria-pressed="false" title="Toggle microphone (continuous listening)">${MIC_SVG}</button>
          <input class="slx-input" type="text" aria-label="Type a command" placeholder="Type a command — e.g. “raise your right arm”" />
          <button class="slx-send" type="submit">Send</button>
        </form>
        <div class="slx-status" aria-live="polite">ready</div>
      </div>
    `;
    document.body.appendChild(root);

    this._root = root;
    this._seg = root.querySelector('.slx-seg');
    this._segBtns = Array.from(root.querySelectorAll('.slx-seg-btn'));
    this._helpBtn = root.querySelector('.slx-help-btn');
    this._help = root.querySelector('.slx-help');
    this._examples = root.querySelector('.slx-examples');
    this._log = root.querySelector('.slx-log');
    this._transcript = root.querySelector('.slx-transcript');
    this._thinking = root.querySelector('.slx-thinking');
    this._thinkText = root.querySelector('.slx-think-text');
    this._thinkTime = root.querySelector('.slx-think-time');
    this._form = root.querySelector('.slx-inputrow');
    this._mic = root.querySelector('.slx-mic');
    this._input = root.querySelector('.slx-input');
    this._statusEl = root.querySelector('.slx-status');

    this._wireEvents();
    this._renderExamples();
    this.setBodyOptions(['mannequin'], 'mannequin');
  }

  // --- wiring ----------------------------------------------------------------

  _wireEvents() {
    this._mic.addEventListener('click', () => this.onMicToggle());

    this._form.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = this._input.value.trim();
      if (!text) return;
      this._input.value = '';
      this.onSubmit(text);
    });

    this._helpBtn.addEventListener('click', () => this._toggleHelp());
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !this._help.hidden) this._toggleHelp(false);
    });

    for (const btn of this._segBtns) {
      btn.addEventListener('click', () => {
        const which = btn.dataset.body;
        if (btn.disabled || !this._available.has(which)) return;
        this.onSelectBody(which);
      });
    }
  }

  _renderExamples() {
    this._examples.innerHTML = '';
    for (const ex of EXAMPLES) {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'slx-example';
      btn.textContent = `“${ex}”`;
      btn.addEventListener('click', () => {
        this._input.value = ex;
        this._input.focus();
        this._toggleHelp(false);
      });
      li.appendChild(btn);
      this._examples.appendChild(li);
    }
  }

  _toggleHelp(force) {
    const open = typeof force === 'boolean' ? force : this._help.hidden;
    this._help.hidden = !open;
    this._help.setAttribute('aria-hidden', String(!open));
    this._helpBtn.setAttribute('aria-expanded', String(open));
  }

  // --- public API ------------------------------------------------------------

  /** Reflect mic listening state in the button (pulse + aria). */
  setMicActive(active) {
    const on = !!active;
    this._mic.classList.toggle('live', on);
    this._mic.setAttribute('aria-pressed', String(on));
  }

  setTranscript(text, isInterim) {
    const t = text == null ? '' : String(text);
    this._transcript.textContent = t;
    this._transcript.classList.toggle('interim', !!isInterim);
    this._transcript.dataset.empty = t ? 'false' : 'true';
  }

  setStatus(text) {
    const t = text == null ? '' : String(text);
    this._statusEl.textContent = t;
    // Lightly flag error-ish statuses so the user notices.
    this._statusEl.classList.toggle('error', /error|fail|timed out|not supported/i.test(t));
  }

  /**
   * Toggle the thinking indicator. While on, a spinner + an elapsed-seconds
   * counter run, and the label escalates so long (multi-second) waits feel
   * intentional rather than broken.
   */
  setThinking(on) {
    const active = !!on;
    if (active) {
      this._thinkStart = (typeof performance !== 'undefined' ? performance.now() : Date.now());
      this._thinking.classList.add('on');
      this._updateThinking();
      if (this._thinkTimer) clearInterval(this._thinkTimer);
      this._thinkTimer = setInterval(() => this._updateThinking(), 200);
    } else {
      this._thinking.classList.remove('on');
      if (this._thinkTimer) {
        clearInterval(this._thinkTimer);
        this._thinkTimer = null;
      }
    }
  }

  _updateThinking() {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const secs = (now - this._thinkStart) / 1000;
    this._thinkTime.textContent = secs < 10 ? `${secs.toFixed(1)}s` : `${Math.round(secs)}s`;

    let msg = 'Thinking…';
    if (secs > 45) msg = 'Deep reasoning — almost there…';
    else if (secs > 20) msg = 'Still working (heavy model)…';
    else if (secs > 8) msg = 'Reasoning…';
    this._thinkText.textContent = msg;
  }

  /** Append a log line. role: 'you' | 'man' | 'sys' (anything else => sys). */
  addLog(role, text) {
    const r = role === 'you' || role === 'man' ? role : 'sys';
    const who = r === 'you' ? 'You' : r === 'man' ? 'Man' : 'System';

    const msg = document.createElement('div');
    msg.className = `slx-msg ${r}`;
    const whoEl = document.createElement('span');
    whoEl.className = 'slx-msg-who';
    whoEl.textContent = who;
    const textEl = document.createElement('span');
    textEl.className = 'slx-msg-text';
    textEl.textContent = text == null ? '' : String(text);
    msg.appendChild(whoEl);
    msg.appendChild(textEl);

    this._log.appendChild(msg);

    // Keep the DOM bounded for very long sessions.
    while (this._log.childElementCount > 150) this._log.removeChild(this._log.firstChild);

    this._log.scrollTop = this._log.scrollHeight;
  }

  /**
   * Declare which bodies exist and which is active. Unavailable options are
   * disabled with an explanatory tooltip.
   * @param {string[]} list e.g. ['mannequin'] or ['mannequin','human']
   * @param {string} active
   */
  setBodyOptions(list, active) {
    const available = Array.isArray(list) && list.length ? list : ['mannequin'];
    this._available = new Set(available);

    for (const btn of this._segBtns) {
      const which = btn.dataset.body;
      const usable = this._available.has(which);
      btn.disabled = !usable;
      if (usable) {
        btn.removeAttribute('title');
      } else {
        btn.title =
          which === 'human'
            ? 'Realistic human isn’t available in this build yet'
            : 'Unavailable';
      }
      const meta = BODY_LABELS[which];
      if (meta) {
        const sub = btn.querySelector('.slx-seg-sub');
        if (sub) sub.textContent = usable ? meta.sub : 'soon';
      }
    }

    const wanted = active && this._available.has(active) ? active : 'mannequin';
    this.setActiveBody(wanted);
  }

  /** Highlight the active body in the segmented control. */
  setActiveBody(which) {
    const w = which === 'human' ? 'human' : 'mannequin';
    this._seg.dataset.active = w;
    for (const btn of this._segBtns) {
      btn.setAttribute('aria-pressed', String(btn.dataset.body === w));
    }
  }
}
