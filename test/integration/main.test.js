// =============================================================================
// main.js integration — boots the real entry point with the heavy boundaries
// mocked (GPU renderer, WebXR, GLB character, LLM) and everything else real
// (Apartment, PoseEngine, Hud, SettingsScreen, InputManager, settings, skills).
// main.js executes on import, so each scenario resets modules and re-imports.
// =============================================================================
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as THREE from 'three';
import { tick } from '../helpers/fakes.js';

// --- controllable boundary state (read by the mock factories on every boot) ---
const ctl = {
  thinkImpl: async () => ({ durationMs: 500, say: 'ok' }),
  xrInit: async () => ({ vr: true, mr: true }),
  humanUsable: false,
  readyReject: null, // value to reject characterManager.ready with
  brokenPoseEngine: false,
  sceneMocks: null, // latest fake SceneManager instance
  xrMocks: null, // latest fake XRManager instance
  cmMocks: null, // latest fake CharacterManager instance
};

vi.mock('../../src/scene/SceneManager.js', () => {
  class SceneManager {
    constructor(canvas) {
      this.canvas = canvas;
      this.added = [];
      this.add = vi.fn((o) => {
        this.added.push(o);
        return o;
      });
      this.start = vi.fn((fn) => {
        this.updateFn = fn;
      });
      ctl.sceneMocks = this;
    }
  }
  return { SceneManager };
});

vi.mock('../../src/xr/XRManager.js', () => {
  class XRManager {
    constructor(sceneManager) {
      this.sceneManager = sceneManager;
      this.init = vi.fn(() => ctl.xrInit());
      this.enterVR = vi.fn();
      this.enterMR = vi.fn();
      ctl.xrMocks = this;
    }
  }
  return { XRManager };
});

vi.mock('../../src/character/CharacterManager.js', () => {
  class CharacterManager {
    constructor() {
      this.object3D = new THREE.Object3D();
      this._active = 'mannequin';
      this.update = vi.fn();
      this.setCanonicalRotation = vi.fn();
      this.hasJoint = vi.fn(() => true);
      this.setActive = vi.fn((which) => {
        this._active = which === 'human' && ctl.humanUsable ? 'human' : 'mannequin';
        return this._active;
      });
      this.getActive = vi.fn(() => this._active);
      this.availableBodies = vi.fn(() =>
        ctl.humanUsable ? ['mannequin', 'human'] : ['mannequin']
      );
      this.ready = ctl.readyReject ? Promise.reject(ctl.readyReject) : Promise.resolve(this);
      ctl.cmMocks = this;
    }
  }
  return { CharacterManager };
});

vi.mock('../../src/agent/agent.js', async (orig) => {
  const actual = await orig();
  return { ...actual, think: (...a) => ctl.thinkImpl(...a) };
});

// The factory is evaluated once and cached across resetModules, so the wrapper
// consults the live ctl flag on every call instead of branching at mock time.
vi.mock('../../src/character/PoseEngine.js', async (orig) => {
  const actual = await orig();
  class PoseEngine extends actual.PoseEngine {
    restore(...a) {
      if (ctl.brokenPoseEngine) throw new Error('restore exploded');
      return super.restore(...a);
    }
    serialize(...a) {
      if (ctl.brokenPoseEngine) throw new Error('serialize exploded');
      return super.serialize(...a);
    }
  }
  return { ...actual, PoseEngine };
});

// --- harness -----------------------------------------------------------------
const STATE_KEY = 'slavex.state';
const BODY_KEY = 'slavex.body';
const SETTINGS_KEY = 'slavex.settings';

let fetchMock;
let logSpy;
let warnSpy;
let errSpy;

function configuredSettings() {
  return { provider: 'openai', model: 'gpt-4o-mini', apiKey: 'sk-k', baseURL: '', useProxy: false };
}

/** Import a FRESH main.js after arranging the environment. */
async function boot({
  appCanvas = true,
  bootEl = false,
  skillsResponse = () => ({ ok: true, status: 200, json: async () => [] }),
  configured = true,
  storage = {},
  speech = false,
} = {}) {
  vi.resetModules();
  document.body.innerHTML = '';
  localStorage.clear();

  if (configured) localStorage.setItem(SETTINGS_KEY, JSON.stringify(configuredSettings()));
  for (const [k, v] of Object.entries(storage)) localStorage.setItem(k, v);

  if (appCanvas) {
    const c = document.createElement('canvas');
    c.id = 'app';
    document.body.appendChild(c);
  }
  if (bootEl) {
    const b = document.createElement('div');
    b.id = 'slx-boot';
    document.body.appendChild(b);
  }

  if (speech) {
    window.SpeechRecognition = class {
      constructor() {
        this.onresult = null;
        this.onstart = null;
        this.onerror = null;
        this.onend = null;
        window.__lastSR = this;
      }
      start() {
        this.onstart && this.onstart();
      }
      stop() {
        this.onend && this.onend();
      }
    };
  } else {
    delete window.SpeechRecognition;
    delete window.webkitSpeechRecognition;
  }

  fetchMock = vi.fn(async (url, opts) => skillsResponse(url, opts));
  vi.stubGlobal('fetch', fetchMock);

  await import('../../src/main.js');
  await tick(0); // let loadSkillCatalog + the ready IIFE settle
  return window.slavex;
}

beforeEach(() => {
  ctl.thinkImpl = async () => ({ durationMs: 500, say: 'ok' });
  ctl.xrInit = async () => ({ vr: true, mr: true });
  ctl.humanUsable = false;
  ctl.readyReject = null;
  ctl.brokenPoseEngine = false;
  logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
  warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
  errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  logSpy.mockRestore();
  warnSpy.mockRestore();
  errSpy.mockRestore();
  vi.unstubAllGlobals();
  delete window.slavex;
  delete window.runCommand;
  delete window.__lastSR;
});

describe('bootstrap', () => {
  it('wires the scene, apartment, character, engine, HUD and debug handles', async () => {
    const sx = await boot();
    expect(sx.scene).toBe(ctl.sceneMocks);
    expect(sx.apartment.object3D.name).toBe('Apartment');
    expect(sx.characterManager).toBe(ctl.cmMocks);
    expect(sx.poseEngine).toBeTruthy();
    expect(sx.hud).toBeTruthy();
    expect(sx.xr).toBe(ctl.xrMocks);
    expect(typeof window.runCommand).toBe('function');
    // scene got both the apartment and the character
    expect(ctl.sceneMocks.added).toContain(sx.apartment.object3D);
    expect(ctl.sceneMocks.added).toContain(sx.characterManager.object3D);
    // the render-loop callback drives character + engine
    const updateSpy = vi.spyOn(sx.poseEngine, 'update');
    ctl.sceneMocks.updateFn(0.016);
    expect(sx.characterManager.update).toHaveBeenCalledWith(0.016);
    expect(updateSpy).toHaveBeenCalledWith(0.016);
  });

  it('reuses an existing #app canvas', async () => {
    await boot({ appCanvas: true });
    expect(ctl.sceneMocks.canvas.id).toBe('app');
  });

  it('creates the canvas when #app is missing', async () => {
    await boot({ appCanvas: false });
    expect(ctl.sceneMocks.canvas.id).toBe('app');
    expect(document.getElementById('app')).toBe(ctl.sceneMocks.canvas);
  });

  it('fades and removes the boot hint when present', async () => {
    await boot({ bootEl: true });
    const el = document.getElementById('slx-boot');
    expect(el.style.opacity).toBe('0');
    // The 700ms removal timer was armed with real timers at import; poll for it
    // generously so loaded CI workers can't flake this.
    await vi.waitFor(() => expect(document.getElementById('slx-boot')).toBeNull(), {
      timeout: 5000,
      interval: 50,
    });
  });

  it('loads the skill catalog from skills.json', async () => {
    const skills = [{ name: 's', description: '', category: '', disableModelInvocation: false, triggers: [], subskills: [], body: 'b' }];
    await boot({ skillsResponse: () => ({ ok: true, json: async () => skills }) });
    expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('skills.json'), { cache: 'force-cache' });
    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining('loaded 1 skills'));
  });

  it('installs an empty catalog for a non-array skills payload', async () => {
    await boot({ skillsResponse: () => ({ ok: true, json: async () => ({ nope: 1 }) }) });
    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining('loaded 0 skills'));
  });

  it('falls back to an empty catalog on a non-OK response', async () => {
    await boot({ skillsResponse: () => ({ ok: false, status: 404, json: async () => ({}) }) });
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('could not load skills.json'),
      expect.any(Error)
    );
  });

  it('falls back to an empty catalog on a network failure', async () => {
    await boot({
      skillsResponse: () => {
        throw new Error('offline');
      },
    });
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('could not load skills.json'), expect.any(Error));
  });

  it('defaults the base URL to / when import.meta.env.BASE_URL is empty', async () => {
    vi.stubEnv('BASE_URL', '');
    try {
      await boot();
      expect(fetchMock).toHaveBeenCalledWith('/skills.json', { cache: 'force-cache' });
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('shows the settings screen on first run (unconfigured)', async () => {
    const sx = await boot({ configured: false });
    expect(sx.settings.screen.isOpen).toBe(true);
    expect(sx.settings.isConfigured()).toBe(false);
  });

  it('keeps the settings screen closed when configured', async () => {
    const sx = await boot({ configured: true });
    expect(sx.settings.screen.isOpen).toBe(false);
    expect(sx.settings.isConfigured()).toBe(true);
  });
});

describe('XR buttons', () => {
  it('reveals buttons per capability and wires them to the XR manager', async () => {
    ctl.xrInit = async () => ({ vr: true, mr: false });
    const sx = await boot();
    await tick(0);
    const btns = [...document.querySelectorAll('.slx-xr-bar button')];
    expect(btns).toHaveLength(2);
    const [vrBtn, mrBtn] = btns;
    expect(vrBtn.hidden).toBe(false);
    expect(mrBtn.hidden).toBe(true);
    vrBtn.click();
    mrBtn.click();
    expect(sx.xr.enterVR).toHaveBeenCalledTimes(1);
    expect(sx.xr.enterMR).toHaveBeenCalledTimes(1);
  });

  it('hides both buttons when init rejects', async () => {
    ctl.xrInit = async () => Promise.reject(new Error('no xr'));
    await boot();
    await tick(0);
    const [vrBtn, mrBtn] = document.querySelectorAll('.slx-xr-bar button');
    expect(vrBtn.hidden).toBe(true);
    expect(mrBtn.hidden).toBe(true);
  });
});

describe('body selection persistence', () => {
  it('restores a saved usable body after ready', async () => {
    ctl.humanUsable = true;
    const sx = await boot({ storage: { [BODY_KEY]: 'human' } });
    await tick(0);
    expect(sx.characterManager.setActive).toHaveBeenCalledWith('human');
  });

  it('ignores a saved body that is not available', async () => {
    ctl.humanUsable = false;
    const sx = await boot({ storage: { [BODY_KEY]: 'human' } });
    await tick(0);
    expect(sx.characterManager.setActive).not.toHaveBeenCalled();
  });

  it('skips re-activation when the saved body is already active', async () => {
    const sx = await boot({ storage: { [BODY_KEY]: 'mannequin' } });
    await tick(0);
    expect(sx.characterManager.setActive).not.toHaveBeenCalled();
  });

  it.each([
    ['an Error', new Error('glb corrupt'), 'glb corrupt'],
    ['a bare string', 'plain failure', 'plain failure'],
  ])('logs a HUD message when ready rejects with %s', async (_l, rejection, fragment) => {
    ctl.readyReject = rejection;
    await boot();
    await tick(0);
    const log = document.querySelector('.slx-log');
    expect(log.textContent).toContain(`character failed to load: ${fragment}`);
    expect(errSpy).toHaveBeenCalledWith('[characterManager.ready]', rejection);
  });

  it('HUD body selection activates the body and persists it', async () => {
    ctl.humanUsable = true;
    const sx = await boot();
    await tick(0); // bodies revealed after ready
    const humanBtn = document.querySelector('.slx-seg-btn[data-body="human"]');
    expect(humanBtn.disabled).toBe(false);
    humanBtn.click();
    expect(sx.characterManager.setActive).toHaveBeenCalledWith('human');
    expect(localStorage.getItem(BODY_KEY)).toBe('human');
  });
});

describe('command pipeline (runCommand)', () => {
  it('thinks, applies the action, logs the say, and records history', async () => {
    const sx = await boot();
    const applySpy = vi.spyOn(sx.poseEngine, 'apply');
    ctl.thinkImpl = async (text, state) => {
      expect(text).toBe('wave');
      expect(state).toHaveProperty('position');
      expect(state).toHaveProperty('history');
      return { durationMs: 700, say: 'hello!' };
    };
    await window.runCommand('wave');
    expect(applySpy).toHaveBeenCalledWith({ durationMs: 700, say: 'hello!' });
    expect(sx.getHistory()).toEqual([{ cmd: 'wave', result: 'hello!' }]);
    expect(document.querySelector('.slx-log').textContent).toContain('hello!');
    expect(document.querySelector('.slx-status').textContent).toBe('ready');
  });

  it.each([
    ['empty string', ''],
    ['whitespace', '   '],
    ['undefined', undefined],
  ])('ignores %s commands', async (_l, cmd) => {
    await boot();
    const think = vi.fn();
    ctl.thinkImpl = think;
    await window.runCommand(cmd);
    expect(think).not.toHaveBeenCalled();
  });

  it('drops a second command while one is in flight', async () => {
    await boot();
    let release;
    const calls = [];
    ctl.thinkImpl = (text) => {
      calls.push(text);
      return new Promise((r) => {
        release = () => r({ durationMs: 100 });
      });
    };
    const first = window.runCommand('first');
    await tick(0);
    await window.runCommand('second'); // inFlight -> early return
    release();
    await first;
    expect(calls).toEqual(['first']);
  });

  it('logs an ellipsis when the action has no say', async () => {
    await boot();
    ctl.thinkImpl = async () => ({ durationMs: 100 });
    await window.runCommand('quiet move');
    expect(document.querySelector('.slx-log').textContent).toContain('…');
  });

  it.each([
    ['say wins', { durationMs: 100, say: 'spoken' }, 'spoken'],
    ['moveTo target', { durationMs: 100, moveTo: { target: 'kitchen' } }, 'walk to kitchen'],
    ['moveTo coords', { durationMs: 100, moveTo: { x: 1, z: 2 } }, 'walk'],
    ['sequence', { durationMs: 100, sequence: { frames: [{ t: 0 }] } }, 'animate'],
    ['pose+root', { durationMs: 100, pose: { Head: [1, 0, 0] }, root: { y: -0.2 } }, 'pose+move'],
    ['pose', { durationMs: 100, pose: { Head: [1, 0, 0] } }, 'pose'],
    ['root', { durationMs: 100, root: { y: -0.2 } }, 'move'],
    ['lookAt', { durationMs: 100, lookAt: [0, 1, 0] }, 'look'],
    ['noop', { durationMs: 100 }, 'act'],
  ])('summarizes %s into history', async (_l, action, expected) => {
    const sx = await boot();
    ctl.thinkImpl = async () => action;
    await window.runCommand('do it');
    expect(sx.getHistory()[0].result).toBe(expected);
  });

  it('trims the rolling history to the last 6 commands', async () => {
    const sx = await boot();
    ctl.thinkImpl = async () => ({ durationMs: 100, say: 'k' });
    for (let i = 0; i < 9; i++) await window.runCommand(`cmd ${i}`);
    const hist = sx.getHistory();
    expect(hist).toHaveLength(6);
    expect(hist[0].cmd).toBe('cmd 3');
    expect(hist[5].cmd).toBe('cmd 8');
  });

  it('truncates very long commands in history to 120 chars', async () => {
    const sx = await boot();
    ctl.thinkImpl = async () => ({ durationMs: 100, say: 'k' });
    await window.runCommand(`go ${'x'.repeat(300)}`);
    expect(sx.getHistory()[0].cmd).toHaveLength(120);
  });

  it('catches a throwing think and reports the error in the HUD', async () => {
    await boot();
    ctl.thinkImpl = async () => {
      throw new Error('brain meltdown');
    };
    await window.runCommand('explode');
    expect(errSpy).toHaveBeenCalledWith('[runCommand]', expect.any(Error));
    expect(document.querySelector('.slx-log').textContent).toContain('command failed: brain meltdown');
    expect(document.querySelector('.slx-status').textContent).toBe('error — see console');
  });

  it('reports a non-Error rejection with its raw value', async () => {
    await boot();
    ctl.thinkImpl = async () => {
      throw 'plain string';
    };
    await window.runCommand('explode');
    expect(document.querySelector('.slx-log').textContent).toContain('command failed: plain string');
  });

  it('aborts a command that exceeds COMMAND_TIMEOUT_MS', async () => {
    await boot();
    ctl.thinkImpl = (_t, _s, _set, opts) =>
      new Promise((_resolve, reject) => {
        opts.signal.addEventListener('abort', () => reject(new Error('aborted by timeout')));
      });
    vi.useFakeTimers();
    try {
      const p = window.runCommand('eternal command');
      await vi.advanceTimersByTimeAsync(120000);
      await p;
    } finally {
      vi.useRealTimers();
    }
    expect(document.querySelector('.slx-log').textContent).toContain('command failed: aborted by timeout');
  });

  it('records an empty summary when the (mocked) brain returns a non-object', async () => {
    const sx = await boot();
    ctl.thinkImpl = async () => null;
    await window.runCommand('void');
    // pushHistory ran with a null action (summary '') before addLog threw on
    // action.say — runCommand's guard caught that and reported the failure.
    expect(sx.getHistory()).toEqual([{ cmd: 'void', result: '' }]);
    expect(document.querySelector('.slx-log').textContent).toContain('command failed');
  });
});

describe('input + voice wiring', () => {
  it('routes HUD text submission into the pipeline', async () => {
    await boot();
    const think = vi.fn(async () => ({ durationMs: 100, say: 'typed!' }));
    ctl.thinkImpl = think;
    const input = document.querySelector('.slx-input');
    input.value = 'typed command';
    document.querySelector('.slx-inputrow').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await tick(10);
    expect(think).toHaveBeenCalledWith('typed command', expect.anything(), expect.anything(), expect.anything());
    const log = document.querySelector('.slx-log').textContent;
    expect(log).toContain('typed command');
  });

  it('shows the final transcript for voice commands', async () => {
    const sx = await boot({ speech: true });
    ctl.thinkImpl = async () => ({ durationMs: 100, say: 'heard' });
    sx.input.startVoice();
    const rec = window.__lastSR;
    rec.onresult({
      resultIndex: 0,
      results: [{ isFinal: true, 0: { transcript: 'spoken command' } }],
    });
    await tick(10);
    expect(document.querySelector('.slx-transcript').textContent).toBe('spoken command');
    expect(document.querySelector('.slx-transcript').classList.contains('interim')).toBe(false);
  });

  it('shows interim transcripts while listening', async () => {
    const sx = await boot({ speech: true });
    sx.input.startVoice();
    window.__lastSR.onresult({
      resultIndex: 0,
      results: [{ isFinal: false, 0: { transcript: 'partial words' } }],
    });
    expect(document.querySelector('.slx-transcript').textContent).toBe('partial words');
    expect(document.querySelector('.slx-transcript').classList.contains('interim')).toBe(true);
  });

  it('reflects voice state changes in the HUD (listening/error/idle)', async () => {
    const sx = await boot({ speech: true });
    sx.input.startVoice(); // onstart -> listening
    expect(document.querySelector('.slx-status').textContent).toBe('listening…');
    expect(document.querySelector('.slx-mic').classList.contains('live')).toBe(true);

    window.__lastSR.onerror({ error: 'not-allowed' }); // fatal -> error state
    expect(document.querySelector('.slx-status').textContent).toContain('mic error: not-allowed');
    expect(document.querySelector('.slx-mic').classList.contains('live')).toBe(false);

    sx.input.startVoice();
    sx.input.stopVoice(); // ends -> idle
    expect(document.querySelector('.slx-status').textContent).toBe('ready');
  });

  it('mic button toggles continuous voice', async () => {
    const sx = await boot({ speech: true });
    const toggleSpy = vi.spyOn(sx.input, 'toggleVoice');
    document.querySelector('.slx-mic').click();
    expect(toggleSpy).toHaveBeenCalled();
    expect(sx.voice).toBe(sx.input.voice);
  });

  it('labels a detail-less mic error "unknown"', async () => {
    const sx = await boot({ speech: true });
    // Drive the wired state-change chain directly with no detail argument.
    sx.input.voice.onStateChange('error');
    expect(document.querySelector('.slx-status').textContent).toBe('mic error: unknown');
  });

  it('sets the no-voice status when speech is unsupported', async () => {
    await boot({ speech: false });
    expect(document.querySelector('.slx-status').textContent).toContain('voice not supported here');
  });

  it('sets the ready status when speech IS supported', async () => {
    await boot({ speech: true });
    expect(document.querySelector('.slx-status').textContent).toContain('ready — tap the mic');
  });
});

describe('settings screen callbacks', () => {
  it('onSave updates the live settings and logs the brain line', async () => {
    const sx = await boot();
    sx.settings.screen._onSave({ provider: 'groq', model: 'llama', useProxy: false, apiKey: 'k', baseURL: '' });
    const log = document.querySelector('.slx-log').textContent;
    expect(log).toContain('Brain set: groq · llama.');
    expect(document.querySelector('.slx-status').textContent).toContain('ready — tap the mic');
  });

  it('onSave renders the proxy suffix and tolerates an empty model', async () => {
    const sx = await boot();
    sx.settings.screen._onSave({ provider: 'custom', model: '', useProxy: true, apiKey: '', baseURL: 'http://x' });
    const log = document.querySelector('.slx-log').textContent;
    expect(log).toContain('Brain set: custom · via proxy.');
  });

  it('onSkip logs offline mode', async () => {
    const sx = await boot({ configured: false });
    sx.settings.screen._onSkip();
    expect(document.querySelector('.slx-log').textContent).toContain('Offline mode');
    expect(document.querySelector('.slx-status').textContent).toContain('offline mode');
  });

  it('saving through the real screen flows into runCommand settings', async () => {
    const sx = await boot();
    // Open, switch to ollama (keyless), save through the real UI.
    sx.settings.open();
    const screen = sx.settings.screen;
    screen._providerSel.value = 'ollama';
    screen._providerSel.dispatchEvent(new Event('change'));
    document.querySelector('[data-save]').click();
    expect(screen.isOpen).toBe(false);

    let seenSettings;
    ctl.thinkImpl = async (_t, _s, settings) => {
      seenSettings = settings;
      return { durationMs: 100 };
    };
    await window.runCommand('test');
    expect(seenSettings.provider).toBe('ollama');
  });
});

describe('state persistence (restore/persist/reset)', () => {
  it('restores pose + history from a valid saved blob', async () => {
    const blob = {
      v: 1,
      engine: { pose: { Head: [10, 0, 0] }, root: { x: 1, y: 0, z: 2, faceDeg: 90, pitchDeg: 0, rollDeg: 0 }, posture: 'standing' },
      history: [
        { cmd: 'older', result: 'r1' },
        { cmd: 'newer', result: '' },
        { notCmd: true },
        'junk',
      ],
      body: 'mannequin',
      ts: 1,
    };
    const sx = await boot({ storage: { [STATE_KEY]: JSON.stringify(blob) } });
    expect(sx.getHistory()).toEqual([
      { cmd: 'older', result: 'r1' },
      { cmd: 'newer', result: '' },
    ]);
    expect(sx.poseEngine.root.x).toBe(1);
    expect(sx.poseEngine.root.z).toBe(2);
    expect(sx.poseEngine.currentPose.Head).toEqual([10, 0, 0]);
  });

  it('ignores a blob with the wrong version', async () => {
    const sx = await boot({ storage: { [STATE_KEY]: JSON.stringify({ v: 99, history: [{ cmd: 'x' }] }) } });
    expect(sx.getHistory()).toEqual([]);
  });

  it('ignores malformed JSON', async () => {
    const sx = await boot({ storage: { [STATE_KEY]: '{broken' } });
    expect(sx.getHistory()).toEqual([]);
  });

  it.each([
    ['null blob', 'null'],
    ['non-object blob', '"str"'],
  ])('ignores %s', async (_l, raw) => {
    const sx = await boot({ storage: { [STATE_KEY]: raw } });
    expect(sx.getHistory()).toEqual([]);
  });

  it('tolerates a blob without history or engine', async () => {
    const sx = await boot({ storage: { [STATE_KEY]: JSON.stringify({ v: 1 }) } });
    expect(sx.getHistory()).toEqual([]);
    expect(sx.poseEngine.root.x).toBe(0);
  });

  it('catches a throwing restore (broken engine) and boots anyway', async () => {
    ctl.brokenPoseEngine = true;
    const blob = { v: 1, engine: { pose: {} }, history: [] };
    const sx = await boot({ storage: { [STATE_KEY]: JSON.stringify(blob) } });
    expect(sx.poseEngine).toBeTruthy();
    expect(warnSpy).toHaveBeenCalledWith('[restoreState]', expect.any(Error));
  });

  // The persist debounce is 250ms of wall-clock by default; fake timers make
  // these tests immune to event-loop starvation when many workers run at once.
  it('persists the state (debounced) after a command', async () => {
    const sx = await boot();
    ctl.thinkImpl = async () => ({ durationMs: 100, say: 'k' });
    vi.useFakeTimers();
    try {
      await window.runCommand('wave');
      expect(localStorage.getItem(STATE_KEY)).toBeNull(); // debounce pending
      await vi.advanceTimersByTimeAsync(250);
    } finally {
      vi.useRealTimers();
    }
    const saved = JSON.parse(localStorage.getItem(STATE_KEY));
    expect(saved.v).toBe(1);
    expect(saved.engine).toBeTruthy();
    expect(saved.history).toEqual([{ cmd: 'wave', result: 'k' }]);
    expect(saved.body).toBe('mannequin');
    expect(sx.getHistory()).toHaveLength(1);
  });

  it('debounce coalesces rapid persists (single write)', async () => {
    await boot();
    ctl.thinkImpl = async () => ({ durationMs: 100, say: 'k' });
    const setSpy = vi.spyOn(localStorage, 'setItem');
    vi.useFakeTimers();
    try {
      await window.runCommand('one');
      await window.runCommand('two'); // resets the pending debounce
      await vi.advanceTimersByTimeAsync(600);
    } finally {
      vi.useRealTimers();
    }
    const stateWrites = setSpy.mock.calls.filter(([k]) => k === STATE_KEY);
    expect(stateWrites).toHaveLength(1);
  });

  it('warns when the debounced persist write fails', async () => {
    ctl.brokenPoseEngine = true; // serialize() throws inside the timer
    await boot();
    ctl.thinkImpl = async () => ({ durationMs: 100, say: 'k' });
    vi.useFakeTimers();
    try {
      await window.runCommand('wave');
      await vi.advanceTimersByTimeAsync(250);
    } finally {
      vi.useRealTimers();
    }
    expect(warnSpy).toHaveBeenCalledWith('[persistState]', expect.any(Error));
  });

  it('resetState clears history, pending persists, and the stored blob', async () => {
    const sx = await boot();
    ctl.thinkImpl = async () => ({ durationMs: 100, say: 'k' });
    vi.useFakeTimers();
    try {
      await window.runCommand('wave');
      sx.resetState(); // pending debounce cleared + history wiped
      await vi.advanceTimersByTimeAsync(600);
    } finally {
      vi.useRealTimers();
    }
    expect(localStorage.getItem(STATE_KEY)).toBeNull();
    expect(sx.getHistory()).toEqual([]);
  });

  it('resetState swallows storage removal failures', async () => {
    const sx = await boot();
    const spy = vi.spyOn(localStorage, 'removeItem').mockImplementation(() => {
      throw new Error('locked');
    });
    expect(() => sx.resetState()).not.toThrow();
    spy.mockRestore();
  });

  it('resetState with no pending persist timer is a no-op for timers', async () => {
    const sx = await boot();
    expect(() => sx.resetState()).not.toThrow();
  });
});

describe('window.slavex debug handles', () => {
  it('settings get/set round-trip through the real settings module', async () => {
    const sx = await boot();
    const before = sx.settings.get();
    expect(before.provider).toBe('openai');
    const after = sx.settings.set({ provider: 'groq', model: 'm' });
    expect(after.provider).toBe('groq');
    expect(sx.settings.get().provider).toBe('groq');
  });

  it('settings.open shows the screen prefilled', async () => {
    const sx = await boot();
    sx.settings.open();
    expect(sx.settings.screen.isOpen).toBe(true);
  });

  it('agent.reloadCatalog re-fetches skills.json', async () => {
    const sx = await boot();
    fetchMock.mockClear();
    const n = await sx.agent.reloadCatalog();
    expect(n).toBe(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('exposes the mocked think as agent.think', async () => {
    const sx = await boot();
    ctl.thinkImpl = async () => ({ durationMs: 123 });
    const action = await sx.agent.think('x', {}, {});
    expect(action.durationMs).toBe(123);
  });

  it('exposes rig + THREE for tooling', async () => {
    const sx = await boot();
    expect(sx.rig.JOINT_NAMES).toContain('Head');
    expect(sx.THREE.Object3D).toBeTruthy();
  });

  it('getHistory returns a copy, not the live array', async () => {
    const sx = await boot();
    ctl.thinkImpl = async () => ({ durationMs: 100, say: 'k' });
    await window.runCommand('wave');
    const h = sx.getHistory();
    h.push({ cmd: 'fake', result: '' });
    expect(sx.getHistory()).toHaveLength(1);
  });
});
