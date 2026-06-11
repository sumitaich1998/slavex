// =============================================================================
// ui/SettingsScreen.js  —  BYO-key startup / settings screen
// =============================================================================
// A polished, dark/glassy modal to configure the brain: pick a provider + model,
// paste an API key, and (advanced) set a custom baseURL / route through the proxy.
// It runs on the user's OWN LLM key, which stays in this browser (localStorage).
//
// Public interface (KEPT STABLE — main.js depends on it):
//   new SettingsScreen({ onSave, onSkip })
//   show(settings?)   -> open (prefilled from `settings` or loadSettings())
//   hide()
//   get isOpen
//
// Extras (additive, no contract change):
//   - provider -> model linkage (preset models + "Other…" free-text)
//   - API-key show/hide, per-provider key help, optional for keyless providers
//   - collapsible Advanced (baseURL + useProxy) with plain-language guidance
//   - "Test connection" (live ping; ✓/✕; never blocks saving; key always scrubbed)
//   - a self-mounted gear button (bottom-left) that reopens this screen anytime
//   - "Play offline" path to the deterministic fallback
//   - accessibility: labels, focus trap, Esc-to-close (only when configured)
//
// SECURITY: the API key is a password field, lives only in localStorage, is sent
// only to the chosen provider, and is NEVER logged or rendered as a text node.
// =============================================================================

import { listProviders, resolveProvider, callLLM } from '../agent/providers.js';
import { loadSettings, saveSettings, normalizeSettings, isConfigured } from '../agent/settings.js';
import { API_BASE } from '../config.js';

const STYLE_ID = 'slavex-settings-style';
const OTHER = '__other__'; // sentinel option value: "type my own model id"
const TEST_TIMEOUT_MS = 20000;

const CSS = `
.slx-set {
  --acc: #7c6cff; --acc2: #b06cff;
  --txt: #eef0f6; --muted: rgba(238,240,246,0.6); --faint: rgba(238,240,246,0.42);
  --glass: rgba(15,18,28,0.94); --line: rgba(255,255,255,0.10); --line-soft: rgba(255,255,255,0.06);
  --ok: #56d364; --err: #ff6b81;
  position: fixed; inset: 0; z-index: 60;
  display: grid; place-items: center; padding: 20px;
  background: rgba(6,8,14,0.66);
  backdrop-filter: blur(7px) saturate(120%); -webkit-backdrop-filter: blur(7px) saturate(120%);
  color: var(--txt);
  font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  -webkit-font-smoothing: antialiased;
  animation: slx-set-fade .18s ease;
}
.slx-set[hidden] { display: none; }
@keyframes slx-set-fade { from { opacity: 0; } to { opacity: 1; } }
.slx-set :focus-visible { outline: 2px solid var(--acc); outline-offset: 2px; border-radius: 8px; }

.slx-set-card {
  position: relative;
  width: min(480px, calc(100vw - 40px));
  max-height: min(92vh, 840px);
  overflow-y: auto; overscroll-behavior: contain;
  padding: 24px 24px 20px;
  border-radius: 20px;
  background: var(--glass);
  border: 1px solid var(--line);
  box-shadow: 0 30px 80px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.05);
  animation: slx-set-pop .2s cubic-bezier(.2,.7,.2,1);
  scrollbar-width: thin; scrollbar-color: rgba(255,255,255,0.2) transparent;
}
@keyframes slx-set-pop { from { opacity: 0; transform: translateY(10px) scale(.98); } to { opacity: 1; transform: none; } }
.slx-set-card::-webkit-scrollbar { width: 9px; }
.slx-set-card::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.16); border-radius: 9px; }

.slx-set-head { display: flex; align-items: center; gap: 9px; margin: 0 38px 4px 0; }
.slx-set-dot { width: 10px; height: 10px; border-radius: 50%; flex: 0 0 auto;
  background: linear-gradient(135deg, var(--acc), var(--acc2)); box-shadow: 0 0 12px rgba(124,108,255,0.8); }
.slx-set-head h2 { margin: 0; font-size: 19px; letter-spacing: .01em; }
.slx-set-sub { margin: 2px 0 18px; font-size: 13px; line-height: 1.55; color: var(--muted); }
.slx-set-sub b { color: var(--txt); }

.slx-set-x {
  position: absolute; top: 14px; right: 14px; width: 32px; height: 32px; border-radius: 50%;
  border: 1px solid var(--line); background: rgba(255,255,255,0.05); color: var(--txt);
  font-size: 19px; line-height: 1; cursor: pointer; display: grid; place-items: center;
  transition: background .15s ease, transform .1s ease;
}
.slx-set-x:hover { background: rgba(255,255,255,0.13); }
.slx-set-x:active { transform: scale(.94); }
.slx-set-x[hidden] { display: none; }

.slx-set-field { display: flex; flex-direction: column; gap: 7px; margin-bottom: 15px; }
.slx-set-label { font-size: 11.5px; font-weight: 700; letter-spacing: .05em; text-transform: uppercase;
  color: rgba(238,240,246,0.66); display: flex; align-items: center; gap: 8px; }
.slx-set-optional { font-weight: 600; letter-spacing: .02em; text-transform: none; font-size: 11px;
  color: var(--acc); background: rgba(124,108,255,0.14); border: 1px solid rgba(124,108,255,0.32);
  padding: 1px 7px; border-radius: 999px; }
.slx-set-optional[hidden] { display: none; }

.slx-set-input {
  width: 100%; padding: 11px 12px; border-radius: 11px; font-family: inherit;
  border: 1px solid var(--line); background: rgba(255,255,255,0.045); color: var(--txt);
  font-size: 14px; outline: none;
  transition: border-color .15s ease, box-shadow .15s ease, background .15s ease;
}
.slx-set-input:hover { background: rgba(255,255,255,0.06); }
.slx-set-input:focus { border-color: var(--acc); box-shadow: 0 0 0 3px rgba(124,108,255,0.25); }
.slx-set-input[hidden] { display: none; }
.slx-set-input.invalid { border-color: var(--err); box-shadow: 0 0 0 3px rgba(255,107,129,0.22); }
.slx-set-input::placeholder { color: var(--faint); }
select.slx-set-input {
  appearance: none; -webkit-appearance: none; cursor: pointer; padding-right: 34px;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8' fill='none'%3E%3Cpath d='M1 1l5 5 5-5' stroke='%23aeb4c6' stroke-width='1.7' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
  background-repeat: no-repeat; background-position: right 13px center;
}

.slx-set-hint { margin: 0; font-size: 12px; line-height: 1.5; color: var(--muted); }
.slx-set-hint a { color: #9fb4ff; text-decoration: none; border-bottom: 1px solid rgba(159,180,255,0.4); }
.slx-set-hint a:hover { color: #c3d0ff; }

.slx-set-keyrow { display: flex; gap: 8px; align-items: stretch; }
.slx-set-keyrow .slx-set-input { flex: 1 1 auto; min-width: 0; }
.slx-set-eye {
  flex: 0 0 auto; padding: 0 14px; border-radius: 11px; border: 1px solid var(--line);
  background: rgba(255,255,255,0.05); color: var(--txt); font-size: 12.5px; font-weight: 600;
  cursor: pointer; font-family: inherit; transition: background .15s ease;
}
.slx-set-eye:hover { background: rgba(255,255,255,0.13); }

.slx-set-adv-toggle {
  background: none; border: none; color: #9fb4ff; cursor: pointer; font-size: 13px; font-weight: 600;
  padding: 2px 0; margin: 2px 0 12px; display: inline-flex; align-items: center; gap: 5px; font-family: inherit;
}
.slx-set-adv-toggle:hover { color: #c3d0ff; }
.slx-set-adv {
  border: 1px solid var(--line-soft); border-radius: 14px; padding: 15px 14px 1px; margin: 0 0 14px;
  background: rgba(255,255,255,0.02);
}
.slx-set-adv[hidden] { display: none; }
.slx-set-check { display: flex; gap: 10px; align-items: flex-start; margin-bottom: 14px; cursor: pointer; }
.slx-set-check input { margin: 2px 0 0; width: 16px; height: 16px; accent-color: var(--acc); flex: 0 0 auto; cursor: pointer; }
.slx-set-check > span { display: flex; flex-direction: column; gap: 3px; }
.slx-set-check b { font-size: 13.5px; font-weight: 600; }

.slx-set-test { display: flex; align-items: center; gap: 12px; margin: 4px 0 12px; flex-wrap: wrap; }
.slx-set-test-out { font-size: 13px; font-weight: 600; display: inline-flex; align-items: center; gap: 7px; min-height: 18px; }
.slx-set-test-out.ok { color: var(--ok); }
.slx-set-test-out.err { color: var(--err); font-weight: 500; font-size: 12.5px; line-height: 1.4; }
.slx-set-test-out.loading { color: var(--muted); }
.slx-set-spin { width: 14px; height: 14px; border-radius: 50%; flex: 0 0 auto; display: inline-block;
  border: 2px solid rgba(255,255,255,0.25); border-top-color: #fff; animation: slx-set-spin .8s linear infinite; }
@keyframes slx-set-spin { to { transform: rotate(360deg); } }

.slx-set-formerr { margin: 0 0 12px; font-size: 13px; line-height: 1.45; color: #ffd0d8;
  background: rgba(255,107,129,0.1); border: 1px solid rgba(255,107,129,0.32); padding: 9px 12px; border-radius: 11px; }
.slx-set-formerr[hidden] { display: none; }

.slx-set-actions { display: flex; gap: 10px; margin-top: 6px; }
.slx-set-btn {
  flex: 1 1 auto; padding: 12px 16px; border-radius: 999px; border: 1px solid var(--line);
  cursor: pointer; font-weight: 700; font-size: 14px; color: #fff; background: rgba(255,255,255,0.07);
  font-family: inherit; transition: background .15s ease, transform .08s ease, filter .15s ease, box-shadow .15s ease;
}
.slx-set-btn:hover { background: rgba(255,255,255,0.13); }
.slx-set-btn:active { transform: scale(.985); }
.slx-set-btn:disabled { opacity: .55; cursor: default; }
.slx-set-btn.primary { background: linear-gradient(135deg, var(--acc), var(--acc2)); border-color: transparent;
  box-shadow: 0 10px 26px rgba(124,108,255,0.4); }
.slx-set-btn.primary:hover { filter: brightness(1.08); }
.slx-set-btn.ghost { flex: 0 0 auto; padding: 9px 16px; font-weight: 600; font-size: 13px; background: rgba(255,255,255,0.05); }
.slx-set-btn.ghost:hover { background: rgba(255,255,255,0.13); }

.slx-set-cap { margin: 12px 0 0; font-size: 12px; line-height: 1.5; color: var(--muted); text-align: center; }
.slx-set-cap b { color: var(--txt); }
.slx-set-priv { margin: 14px 0 0; font-size: 11.5px; line-height: 1.5; color: var(--faint); text-align: center;
  border-top: 1px solid var(--line-soft); padding-top: 12px; }

/* Self-mounted reopen button (visible whenever the modal is closed). */
.slx-set-gear {
  position: fixed; z-index: 40;
  left: 16px; bottom: max(16px, env(safe-area-inset-bottom));
  width: 44px; height: 44px; border-radius: 50%; display: grid; place-items: center;
  border: 1px solid rgba(255,255,255,0.14); background: rgba(17,20,31,0.72); color: #eef0f6;
  backdrop-filter: blur(14px) saturate(140%); -webkit-backdrop-filter: blur(14px) saturate(140%);
  box-shadow: 0 8px 24px rgba(0,0,0,0.35); cursor: pointer;
  transition: transform .15s ease, background .2s ease;
}
.slx-set-gear:hover { transform: translateY(-2px) rotate(35deg); background: rgba(25,28,42,0.88); }
.slx-set-gear:focus-visible { outline: 2px solid #7c6cff; outline-offset: 2px; }
.slx-set-gear[hidden] { display: none; }
.slx-set-gear svg { display: block; }

@media (max-width: 760px) {
  .slx-set-gear { bottom: calc(150px + env(safe-area-inset-bottom)); }
  .slx-set-card { padding: 20px 18px 16px; border-radius: 18px; }
}
@media (prefers-reduced-motion: reduce) {
  .slx-set, .slx-set-card, .slx-set-gear, .slx-set-spin { animation: none !important; transition: none !important; }
}
`;

const GEAR_SVG = `
<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <circle cx="12" cy="12" r="3.1"></circle>
  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
</svg>`;

export class SettingsScreen {
  /**
   * @param {{ onSave?: (settings:object)=>void, onSkip?: ()=>void }} opts
   */
  constructor({ onSave, onSkip } = {}) {
    this._onSave = typeof onSave === 'function' ? onSave : () => {};
    this._onSkip = typeof onSkip === 'function' ? onSkip : () => {};
    this._open = false;
    this._lastFocus = null;

    if (!document.getElementById(STYLE_ID)) {
      const style = document.createElement('style');
      style.id = STYLE_ID;
      style.textContent = CSS;
      document.head.appendChild(style);
    }

    const providerOptions = listProviders()
      .map((p) => `<option value="${esc(p.id)}">${esc(p.label)}</option>`)
      .join('');

    const root = document.createElement('div');
    root.className = 'slx-set';
    root.hidden = true;
    root.innerHTML = `
      <div class="slx-set-card" role="dialog" aria-modal="true" aria-labelledby="slx-set-title" aria-describedby="slx-set-sub">
        <button type="button" class="slx-set-x" data-close aria-label="Close settings" hidden>&times;</button>

        <div class="slx-set-head">
          <span class="slx-set-dot" aria-hidden="true"></span>
          <h2 id="slx-set-title">Connect your AI brain</h2>
        </div>
        <p id="slx-set-sub" class="slx-set-sub">
          slavex thinks with <b>your</b> LLM key — it stays in this browser and is sent only to the
          provider you pick. Add a key to play with the full AI brain, or play offline with built-in motions.
        </p>

        <div class="slx-set-field">
          <label class="slx-set-label" for="slx-set-provider">Provider</label>
          <select id="slx-set-provider" class="slx-set-input" data-provider>${providerOptions}</select>
        </div>

        <div class="slx-set-field">
          <label class="slx-set-label" for="slx-set-model">Model</label>
          <select id="slx-set-model" class="slx-set-input" data-model-select></select>
          <input class="slx-set-input" data-model-other type="text" autocomplete="off" spellcheck="false"
                 placeholder="model id (e.g. gpt-4o-mini)" aria-label="Custom model id" hidden />
        </div>

        <div class="slx-set-field" data-key-field>
          <label class="slx-set-label" for="slx-set-key">
            API key <span class="slx-set-optional" data-key-optional hidden>optional</span>
          </label>
          <div class="slx-set-keyrow">
            <input id="slx-set-key" class="slx-set-input" data-key type="password" autocomplete="off"
                   autocapitalize="off" spellcheck="false" placeholder="sk-…" />
            <button type="button" class="slx-set-eye" data-key-toggle aria-pressed="false" aria-label="Show API key">Show</button>
          </div>
          <p class="slx-set-hint" data-key-help></p>
        </div>

        <button type="button" class="slx-set-adv-toggle" data-adv-toggle aria-expanded="false" aria-controls="slx-set-adv">
          Advanced <span data-adv-caret>&#9662;</span>
        </button>
        <div id="slx-set-adv" class="slx-set-adv" data-adv hidden>
          <div class="slx-set-field">
            <label class="slx-set-label" for="slx-set-baseurl">Base URL</label>
            <input id="slx-set-baseurl" class="slx-set-input" data-baseurl type="text" autocomplete="off"
                   spellcheck="false" placeholder="https://your-host/v1" />
            <p class="slx-set-hint">Overrides the provider default. Needed for <b>Custom</b>, self-hosted, or Ollama on another host.</p>
          </div>
          <label class="slx-set-check">
            <input type="checkbox" data-proxy />
            <span>
              <b>Route through the local server</b>
              <span class="slx-set-hint">Avoids browser CORS and keeps your key off the page. <b>PC only</b> — leave off for Quest / headset.</span>
            </span>
          </label>
        </div>

        <div class="slx-set-test">
          <button type="button" class="slx-set-btn ghost" data-test>Test connection</button>
          <span class="slx-set-test-out" data-test-out role="status" aria-live="polite"></span>
        </div>

        <p class="slx-set-formerr" data-formerr role="alert" hidden></p>

        <div class="slx-set-actions">
          <button type="button" class="slx-set-btn" data-offline
                  title="Skip the key — the character uses built-in deterministic motions. Add a key later via the gear button.">Play offline</button>
          <button type="button" class="slx-set-btn primary" data-save>Save &amp; Play</button>
        </div>
        <p class="slx-set-cap">No key? <b>Play offline</b> uses built-in motions (wave, sit, walk, basic poses) — no AI, fully on-device.</p>

        <p class="slx-set-priv">Your key is stored only in this browser (localStorage) and sent only to the provider you choose.</p>
      </div>
    `;
    document.body.appendChild(root);

    this._root = root;
    this._card = root.querySelector('.slx-set-card');
    this._closeBtn = root.querySelector('[data-close]');
    this._providerSel = root.querySelector('[data-provider]');
    this._modelSel = root.querySelector('[data-model-select]');
    this._modelOther = root.querySelector('[data-model-other]');
    this._keyInput = root.querySelector('[data-key]');
    this._keyToggle = root.querySelector('[data-key-toggle]');
    this._keyHelp = root.querySelector('[data-key-help]');
    this._keyOptional = root.querySelector('[data-key-optional]');
    this._advToggle = root.querySelector('[data-adv-toggle]');
    this._advCaret = root.querySelector('[data-adv-caret]');
    this._adv = root.querySelector('[data-adv]');
    this._baseUrlInput = root.querySelector('[data-baseurl]');
    this._proxyInput = root.querySelector('[data-proxy]');
    this._testBtn = root.querySelector('[data-test]');
    this._testOut = root.querySelector('[data-test-out]');
    this._formErr = root.querySelector('[data-formerr]');

    // Self-mounted reopen button (bottom-left). Reopens prefilled from storage.
    const gear = document.createElement('button');
    gear.type = 'button';
    gear.className = 'slx-set-gear';
    gear.title = 'Brain settings (provider / API key)';
    gear.setAttribute('aria-label', 'Open brain settings');
    gear.innerHTML = GEAR_SVG;
    gear.addEventListener('click', () => this.show(loadSettings()));
    document.body.appendChild(gear);
    this._gear = gear;

    this._wire();
    this._syncProvider();
  }

  // --- wiring ----------------------------------------------------------------
  _wire() {
    this._providerSel.addEventListener('change', () => this._onProvider());
    this._modelSel.addEventListener('change', () => {
      const isOther = this._modelSel.value === OTHER;
      this._toggleModelOther(isOther, isOther);
      this._resetTest();
      this._clearInvalid();
    });
    this._keyToggle.addEventListener('click', () => this._setKeyVisible(this._keyInput.type === 'password'));
    this._advToggle.addEventListener('click', () => this._setAdvanced(this._adv.hidden));
    this._testBtn.addEventListener('click', () => this._test());
    this._closeBtn.addEventListener('click', () => this._dismiss());
    this._root.querySelector('[data-save]').addEventListener('click', () => this._save());
    this._root.querySelector('[data-offline]').addEventListener('click', () => this._offline());

    // Editing clears stale validation / test state.
    for (const el of [this._keyInput, this._modelOther, this._baseUrlInput]) {
      el.addEventListener('input', () => {
        this._clearInvalid();
        this._clearFormError();
        this._resetTest();
      });
    }

    // Listen on the document (gated by isOpen) so Esc + the focus trap work even
    // when focus is momentarily outside the card (e.g. just after the gear click).
    document.addEventListener('keydown', (e) => this._onKeydown(e), true);
    // Click on the dimmed backdrop dismisses — but only when already configured.
    this._root.addEventListener('mousedown', (e) => {
      if (e.target === this._root) this._dismiss();
    });
  }

  // --- provider / model linkage ---------------------------------------------
  /** Rebuild the model list for the selected provider; set the model value. */
  _syncProvider(modelToSet) {
    const preset = resolveProvider(this._providerSel.value);
    const models = Array.isArray(preset.models) ? preset.models : [];
    this._modelSel.innerHTML =
      models.map((m) => `<option value="${esc(m)}">${esc(m)}</option>`).join('') +
      `<option value="${OTHER}">Other…</option>`;

    const want = modelToSet != null && modelToSet !== '' ? modelToSet : preset.defaultModel || '';
    this._setModelValue(want);

    this._keyHelp.innerHTML = renderKeyHelp(preset);
    this._keyOptional.hidden = !!preset.requiresKey;
    this._keyInput.placeholder = preset.requiresKey ? 'sk-…' : 'optional — not required for this provider';
    this._baseUrlInput.placeholder = preset.baseURL || 'https://your-host/v1';
  }

  _onProvider() {
    this._syncProvider();
    // Custom needs a base URL — surface Advanced so it isn't hidden.
    if (resolveProvider(this._providerSel.value).id === 'custom') this._setAdvanced(true);
    this._resetTest();
    this._clearFormError();
    this._clearInvalid();
  }

  /** Select `val` in the model dropdown, or fall to the "Other…" free-text input. */
  _setModelValue(val, focusOther = false) {
    const v = val == null ? '' : String(val);
    const preset = resolveProvider(this._providerSel.value);
    const inList = v !== '' && (preset.models || []).includes(v);
    if (inList) {
      this._modelSel.value = v;
      this._toggleModelOther(false);
    } else if (v) {
      this._modelSel.value = OTHER;
      this._modelOther.value = v;
      this._toggleModelOther(true, focusOther);
    } else if ((preset.models || []).length) {
      this._modelSel.selectedIndex = 0;
      this._toggleModelOther(false);
    } else {
      this._modelSel.value = OTHER;
      this._modelOther.value = '';
      this._toggleModelOther(true, focusOther);
    }
  }

  _toggleModelOther(on, focus = false) {
    this._modelOther.hidden = !on;
    if (on && focus) {
      try {
        this._modelOther.focus();
      } catch {
        /* not focusable yet */
      }
    }
  }

  _currentModel() {
    const raw = this._modelSel.value === OTHER ? this._modelOther.value : this._modelSel.value;
    return String(raw || '').trim();
  }

  // --- small UI state --------------------------------------------------------
  _setKeyVisible(on) {
    this._keyInput.type = on ? 'text' : 'password';
    this._keyToggle.textContent = on ? 'Hide' : 'Show';
    this._keyToggle.setAttribute('aria-pressed', String(!!on));
    this._keyToggle.setAttribute('aria-label', on ? 'Hide API key' : 'Show API key');
  }

  _setAdvanced(open) {
    this._adv.hidden = !open;
    this._advToggle.setAttribute('aria-expanded', String(!!open));
    if (this._advCaret) this._advCaret.innerHTML = open ? '&#9652;' : '&#9662;';
  }

  _setTest(state, text) {
    const el = this._testOut;
    el.classList.remove('ok', 'err', 'loading');
    if (state) el.classList.add(state);
    if (state === 'loading') {
      el.textContent = '';
      const spin = document.createElement('span');
      spin.className = 'slx-set-spin';
      spin.setAttribute('aria-hidden', 'true');
      el.appendChild(spin);
      el.appendChild(document.createTextNode(text || 'Testing…'));
    } else if (state === 'ok') {
      el.textContent = `\u2713 ${text || 'Connected'}`;
    } else if (state === 'err') {
      el.textContent = `\u2715 ${text || 'Failed'}`;
    } else {
      el.textContent = text || '';
    }
  }

  _resetTest() {
    this._setTest(null, '');
    this._testBtn.disabled = false;
  }

  _showFormError(msg) {
    this._formErr.textContent = msg || '';
    this._formErr.hidden = !msg;
  }
  _clearFormError() {
    this._formErr.hidden = true;
    this._formErr.textContent = '';
  }
  _clearInvalid() {
    for (const el of this._card.querySelectorAll('.slx-set-input.invalid')) el.classList.remove('invalid');
  }

  // --- public API (KEEP STABLE) ---------------------------------------------
  /** Open the screen, prefilled from `settings` (or the persisted settings). */
  show(settings) {
    const s = normalizeSettings(settings || loadSettings());
    this._providerSel.value = resolveProvider(s.provider).id;
    this._syncProvider(s.model);
    this._keyInput.value = s.apiKey || '';
    this._setKeyVisible(false);
    this._baseUrlInput.value = s.baseURL || '';
    this._proxyInput.checked = !!s.useProxy;
    this._setAdvanced(!!(s.baseURL || s.useProxy) || resolveProvider(s.provider).id === 'custom');
    this._resetTest();
    this._clearFormError();
    this._clearInvalid();

    // Esc / backdrop / close-X only when the user already has a working brain.
    this._closeBtn.hidden = !this._canDismiss();

    this._lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this._root.hidden = false;
    this._open = true;
    if (this._gear) this._gear.hidden = true;

    const focusFirst = () => {
      try {
        this._providerSel.focus();
      } catch {
        /* ignore */
      }
    };
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(focusFirst);
    else focusFirst();
  }

  hide() {
    this._root.hidden = true;
    this._open = false;
    if (this._gear) this._gear.hidden = false;
    if (this._lastFocus && typeof this._lastFocus.focus === 'function') {
      try {
        this._lastFocus.focus();
      } catch {
        /* ignore */
      }
    }
    this._lastFocus = null;
  }

  get isOpen() {
    return this._open;
  }

  // --- collect / actions -----------------------------------------------------
  _collect() {
    return {
      provider: this._providerSel.value,
      model: this._currentModel(),
      apiKey: this._keyInput.value, // exact: keys are not trimmed
      baseURL: this._baseUrlInput.value.trim(),
      useProxy: this._proxyInput.checked,
    };
  }

  _save() {
    const s = this._collect();
    const preset = resolveProvider(s.provider);
    this._clearFormError();
    this._clearInvalid();

    if (!s.model) {
      return this._fail(this._modelSel.value === OTHER ? this._modelOther : this._modelSel, 'Choose or enter a model id.');
    }
    if (preset.requiresKey && !s.apiKey) {
      return this._fail(this._keyInput, `${preset.label} needs an API key. Add one, or use “Play offline”.`);
    }
    if (s.provider === 'custom' && !s.baseURL) {
      this._setAdvanced(true);
      return this._fail(this._baseUrlInput, 'A Custom provider needs a Base URL (Advanced).');
    }

    const merged = saveSettings(s);
    this.hide();
    this._onSave(merged);
  }

  _fail(el, msg) {
    this._showFormError(msg);
    if (el) {
      el.classList.add('invalid');
      try {
        el.focus();
      } catch {
        /* ignore */
      }
    }
  }

  _offline() {
    this.hide();
    this._onSkip();
  }

  _dismiss() {
    if (!this._canDismiss()) return; // first run: force an explicit choice
    this.hide();
  }

  _canDismiss() {
    try {
      return isConfigured(loadSettings());
    } catch {
      return false;
    }
  }

  // --- test connection (live ping; never blocks saving) ----------------------
  async _test() {
    const s = this._collect();
    const preset = resolveProvider(s.provider);
    this._clearFormError();

    if (!s.model) {
      this._setTest('err', 'Pick a model first.');
      return;
    }
    if (preset.requiresKey && !s.apiKey) {
      this._setTest('err', 'Add an API key to test.');
      return;
    }
    if (s.provider === 'custom' && !s.baseURL) {
      this._setAdvanced(true);
      this._setTest('err', 'Set a Base URL first.');
      return;
    }

    this._testBtn.disabled = true;
    this._setTest('loading', 'Testing…');

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TEST_TIMEOUT_MS);
    try {
      if (s.useProxy) {
        await this._pingProxy(s, controller.signal);
        this._setTest('ok', 'Server reachable');
      } else {
        const reply = await callLLM(s, [{ role: 'user', content: 'Reply with just: ok' }], {
          timeoutMs: TEST_TIMEOUT_MS,
          maxTokens: 8,
          temperature: 0,
          signal: controller.signal,
        });
        this._setTest('ok', reply && reply.trim() ? 'Connected' : 'Connected (empty reply)');
      }
    } catch (err) {
      this._setTest('err', this._scrub(humanizeError(err, s)));
    } finally {
      clearTimeout(timer);
      this._testBtn.disabled = false;
    }
  }

  /** Ping the Express proxy the same way the agent would (server holds the key). */
  async _pingProxy(s, signal) {
    const res = await fetch(`${API_BASE}/api/command`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'wave', state: {}, settings: { ...s, useProxy: false } }),
      signal,
    });
    if (!res.ok) throw new Error(`server HTTP ${res.status}`);
    const data = await res.json().catch(() => null);
    if (!data || !data.action) throw new Error('server returned no action');
  }

  /** Belt-and-suspenders: strip anything key-shaped (and the literal key) from text. */
  _scrub(text) {
    let t = String(text == null ? '' : text);
    const key = this._keyInput.value;
    if (key && key.length >= 4) t = t.split(key).join('***');
    return t.replace(/sk-[A-Za-z0-9_\-]{6,}/g, 'sk-***').slice(0, 240);
  }

  // --- keyboard --------------------------------------------------------------
  _onKeydown(e) {
    if (!this._open) return;
    if (e.key === 'Escape') {
      if (this._canDismiss()) {
        e.preventDefault();
        this._dismiss();
      }
      return;
    }
    if (e.key === 'Enter') {
      const t = e.target;
      if (t === this._keyInput || t === this._modelOther || t === this._baseUrlInput) {
        e.preventDefault();
        this._save();
      }
      return;
    }
    if (e.key === 'Tab') this._trapTab(e);
  }

  _trapTab(e) {
    const f = this._focusables();
    if (!f.length) return;
    const first = f[0];
    const last = f[f.length - 1];
    const active = document.activeElement;
    // Focus escaped the card (or nothing focused) — pull it back in.
    if (!this._card.contains(active)) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
      return;
    }
    if (e.shiftKey && active === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  }

  _focusables() {
    const sel =
      'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    return Array.from(this._card.querySelectorAll(sel)).filter(
      (el) => !el.hidden && el.offsetParent !== null
    );
  }
}

// --- helpers (module-private) -------------------------------------------------

/** Build the key-help line: link the leading host token, escape the rest. */
function renderKeyHelp(preset) {
  const help = (preset && preset.keyHelp) || '';
  if (!help) return '';
  const linked = linkifyHost(help);
  return preset.requiresKey ? `Get your key → ${linked}` : linked;
}

/** If `text` starts with a host token, render it as a safe link; escape the rest. */
function linkifyHost(text) {
  const m = String(text).match(/^([a-z0-9-]+(?:\.[a-z0-9-]+)+(?:\/[^\s]*)?)([\s\S]*)$/i);
  if (!m) return esc(text);
  const host = m[1];
  const rest = esc(m[2] || '');
  const href = 'https://' + host.replace(/^https?:\/\//i, '');
  return `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(host)}</a>${rest}`;
}

/** Turn a (key-scrubbed-downstream) error into a friendly, actionable message. */
function humanizeError(err, s) {
  const raw = ((err && err.message) || String(err || 'error')).trim();
  if (/abort|timed out/i.test(raw)) return 'Timed out — check the Base URL and your network.';
  if (/failed to fetch|networkerror|load failed|err_|cors/i.test(raw)) {
    return s && s.useProxy
      ? 'Could not reach the local server. Is it running (npm run dev)?'
      : 'Network/CORS blocked in the browser. Many providers (e.g. OpenAI) need the proxy — enable “Route through the local server” in Advanced (PC only).';
  }
  if (/HTTP 401|HTTP 403|unauthorized|invalid.*key|incorrect api key/i.test(raw)) {
    return 'Rejected (401/403) — the API key looks wrong for this provider.';
  }
  if (/HTTP 404|no such model|model.*not.*found/i.test(raw)) return 'Not found (404) — check the model id and Base URL.';
  if (/HTTP 429|rate.?limit/i.test(raw)) return 'Rate-limited (429) — try again shortly.';
  return raw;
}

function esc(s) {
  return String(s == null ? '' : s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
  );
}
