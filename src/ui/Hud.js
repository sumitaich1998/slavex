// =============================================================================
// Hud.js  —  minimal DOM overlay: mic button, transcript, status, log, thinking.
// =============================================================================
// Contract:
//   new Hud({ onMicToggle })
//     .setTranscript(text, isInterim)
//     .setStatus(text)
//     .setThinking(bool)
//     .addLog(role, text)
//
// Styling is intentionally minimal (a small injected <style>). The voice/ui agent
// will make this beautiful in Phase 1 while keeping the method surface above.
// =============================================================================

const STYLE_ID = 'slavex-hud-style';
const CSS = `
.slx-hud { position: fixed; inset: 0; pointer-events: none; font-family: ui-sans-serif, system-ui, -apple-system, sans-serif; color: #e7e9ee; }
.slx-hud * { pointer-events: auto; }
.slx-top { position: absolute; top: 12px; left: 12px; right: 12px; display: flex; align-items: center; gap: 12px; }
.slx-mic { width: 52px; height: 52px; border-radius: 50%; border: none; cursor: pointer; font-size: 22px; background: #2b6cf6; color: #fff; box-shadow: 0 4px 14px rgba(0,0,0,.35); transition: background .15s, transform .1s; }
.slx-mic:hover { transform: scale(1.05); }
.slx-mic.live { background: #e0334b; animation: slx-pulse 1.1s ease-in-out infinite; }
@keyframes slx-pulse { 0%,100% { box-shadow: 0 0 0 0 rgba(224,51,75,.55);} 50% { box-shadow: 0 0 0 12px rgba(224,51,75,0);} }
.slx-lines { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.slx-transcript { font-size: 16px; min-height: 20px; opacity: .95; text-shadow: 0 1px 2px rgba(0,0,0,.6); }
.slx-transcript.interim { opacity: .55; font-style: italic; }
.slx-status { font-size: 12px; opacity: .65; }
.slx-thinking { display: none; align-items: center; gap: 6px; font-size: 13px; color: #9fc0ff; }
.slx-thinking.on { display: flex; }
.slx-dot { width: 7px; height: 7px; border-radius: 50%; background: #9fc0ff; animation: slx-bounce 1s infinite; }
.slx-dot:nth-child(2){ animation-delay:.15s } .slx-dot:nth-child(3){ animation-delay:.3s }
@keyframes slx-bounce { 0%,80%,100%{ transform: translateY(0); opacity:.4 } 40%{ transform: translateY(-5px); opacity:1 } }
.slx-log { position: absolute; bottom: 12px; left: 12px; width: min(380px, 60vw); max-height: 34vh; overflow-y: auto; display: flex; flex-direction: column; gap: 6px; background: rgba(16,18,26,.55); backdrop-filter: blur(6px); border: 1px solid rgba(255,255,255,.08); border-radius: 10px; padding: 10px; font-size: 13px; }
.slx-log:empty { display: none; }
.slx-msg { line-height: 1.35; }
.slx-msg .who { font-weight: 700; opacity: .85; margin-right: 6px; }
.slx-msg.you .who { color: #7fd1ff; }
.slx-msg.man .who { color: #ffd27f; }
.slx-msg.sys .who { color: #b0b6c2; }
`;

export class Hud {
  constructor({ onMicToggle } = {}) {
    this.onMicToggle = onMicToggle || (() => {});

    if (!document.getElementById(STYLE_ID)) {
      const style = document.createElement('style');
      style.id = STYLE_ID;
      style.textContent = CSS;
      document.head.appendChild(style);
    }

    const root = document.createElement('div');
    root.className = 'slx-hud';
    root.innerHTML = `
      <div class="slx-top">
        <button class="slx-mic" title="Toggle microphone" aria-label="Toggle microphone">🎤</button>
        <div class="slx-lines">
          <div class="slx-transcript"></div>
          <div class="slx-status">ready</div>
          <div class="slx-thinking"><span class="slx-dot"></span><span class="slx-dot"></span><span class="slx-dot"></span><span>thinking…</span></div>
        </div>
      </div>
      <div class="slx-log"></div>
    `;
    document.body.appendChild(root);

    this._root = root;
    this._mic = root.querySelector('.slx-mic');
    this._transcript = root.querySelector('.slx-transcript');
    this._status = root.querySelector('.slx-status');
    this._thinking = root.querySelector('.slx-thinking');
    this._log = root.querySelector('.slx-log');

    this._mic.addEventListener('click', () => this.onMicToggle());
  }

  /** Reflect mic state in the button (called by main on state changes). */
  setMicActive(active) {
    this._mic.classList.toggle('live', !!active);
  }

  setTranscript(text, isInterim) {
    this._transcript.textContent = text || '';
    this._transcript.classList.toggle('interim', !!isInterim);
  }

  setStatus(text) {
    this._status.textContent = text == null ? '' : String(text);
  }

  setThinking(on) {
    this._thinking.classList.toggle('on', !!on);
  }

  /** role: 'you' | 'man' | 'sys' (others render as system). */
  addLog(role, text) {
    const r = role === 'you' || role === 'man' ? role : 'sys';
    const who = r === 'you' ? 'You' : r === 'man' ? 'Man' : 'Sys';
    const msg = document.createElement('div');
    msg.className = `slx-msg ${r}`;
    msg.innerHTML = `<span class="who">${who}</span><span class="what"></span>`;
    msg.querySelector('.what').textContent = text == null ? '' : String(text);
    this._log.appendChild(msg);
    this._log.scrollTop = this._log.scrollHeight;
  }
}
