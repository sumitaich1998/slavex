# slavex

A man stands in a furnished 3D apartment in your browser. **You speak (or type) a
command** and he does it — anything. A backend "brain" (the `cursor-agent` CLI
running a reasoning LLM) translates your natural language into a structured JSON
**Action** of joint rotations / movement, and the frontend's `PoseEngine` smoothly
applies it. There are **no hardcoded commands**: the brain infers plausible,
anatomically-correct joint angles for whatever you ask.

Two switchable bodies share the exact same motion pipeline:

- **Mannequin** (default) — a clean articulated artist's mannequin, generated
  directly from the canonical skeleton, so every joint is exact by construction.
- **Realistic human** — a photoreal, fully-clothed rigged humanoid GLB (a *Ready
  Player Me* avatar with PBR skin/clothes and full fingers + legs), driven by the
  *same* canonical poses via skeleton retargeting.

```
voice / text ──▶ POST /api/command ──▶ brain (cursor-agent + LLM) ──▶ Action(JSON)
            ◀── PoseEngine.apply ◀── CharacterManager (mannequin | human) ◀──┘
```

## Requirements

- **Node ≥ 20** (built & tested on v25). ES modules (`"type":"module"`).
- **Google Chrome** (recommended) for **voice input** — it uses the Web Speech
  API. A text box is always available as a fallback, so any modern browser works
  for typed commands.
- **`cursor-agent`** installed **and logged in** — this is the man's brain. Verify
  with `cursor-agent --version` and `cursor-agent status`. The server runs it
  headlessly in read-only mode:
  `cursor-agent -p '<PROMPT>' --output-format json --mode ask --trust --model <BRAIN_MODEL>`
  (`--mode ask` = read-only so the brain can't edit files; `--trust` is required).
  If `cursor-agent` is missing or not logged in, the app still runs — it falls
  back to a deterministic keyword matcher so the pipeline never breaks (replies
  are prefixed `(brain offline)`).

## Install & run

```bash
npm install
```

**Development** (hot-reloading frontend + API, with the Vite dev server proxying
`/api` to the brain server):

```bash
npm run dev          # Vite → http://localhost:5173   +   API → http://localhost:8787
```

Open **http://localhost:5173**.

**Production** (build the frontend, then serve the static app *and* the API from a
single origin):

```bash
npm run build
npm start            # everything on http://localhost:8787
```

Open **http://localhost:8787**. Health check: `curl http://localhost:8787/api/health` → `{"ok":true}`.

## Using it

Tap the **mic** (Chrome) and speak, or **type** a command and press Enter / Send.
Tap **?** for examples. Try:

- `raise your right arm` · `T-pose` · `wave` · `point your left index finger down`
- `sit down` · `stand up` · `bend over` · `look up`
- `walk to the kitchen` · `walk to the couch and wave` · `turn around`

Switch bodies anytime with the **Mannequin / Realistic human** toggle (top-right);
your choice is remembered in `localStorage`. Drag to orbit the camera (scroll to
zoom).

### How commands flow

1. The frontend POSTs `{ text, state }` to `/api/command` (`state` = a compact
   summary of the body's current position/posture from `PoseEngine.getStateSummary()`).
2. `server/brainPrompt.js` builds a prompt: the rotation convention, the exact
   joint names, the Action schema, worked calibration examples, the relevant
   **motion skills**, and the current state.
3. `server/brain.js` runs `cursor-agent`, extracts the JSON Action from the
   envelope, and `normalizeAction()`s it (permissive, never throws).
4. The frontend `PoseEngine` interpolates the body toward the Action
   (quaternion-slerp poses, a procedural walk cycle, look-at, and subtle idle life).

## The brain model & latency

The default model is **Opus 4.8 Max Thinking (fast)** — `claude-opus-4-8-thinking-max-fast`.
It *reasons* before answering, so a single command legitimately takes **~15–60+
seconds**. The HUD shows a live "thinking…" timer; the client waits up to 120s and
the server falls back to a deterministic Action at 100s so you're never left
hanging.

Pick the model with the **`BRAIN_MODEL`** env var (no code changes):

```bash
# Faster, still smart:
BRAIN_MODEL=claude-opus-4-8-thinking-low-fast npm start
# Much faster, lighter reasoning:
BRAIN_MODEL=composer-2.5-fast npm start
```

Other tunables: `BRAIN_TIMEOUT_MS` (server-side hard timeout, default 100000),
`PORT` (default 8787).

## The two bodies & bringing your own

Both bodies live behind `CharacterManager` and are driven by identical canonical
poses, so switching is instant and seamless.

- **Mannequin** — built from `src/character/rig.js` (51 joints incl. 5 fingers ×
  3 per hand). Exact by construction; the precision reference.
- **Realistic human** — `public/models/human.glb`, mapped to the canonical rig and
  driven through `src/character/retarget.js` (rotation-only retargeting; auto
  upright/facing alignment; scaled to ~1.8 m with feet on the floor). Each GLB
  bone's "pointing" axis is taken from the **anatomical** primary child (down the
  limb / up the spine), not the geometrically-longest child — so the neutral
  stance is reliably upright on any rig (see *Posture* below). It is only offered
  in the UI once it has loaded and is verified to have fingers + legs.

**Drop in your own avatar:** replace `public/models/human.glb`, or point at any
URL/path:

```bash
CHARACTER_GLB=/models/my-avatar.glb npm run dev    # or set globalThis.CHARACTER_GLB
```

Bone names are **auto-detected** (`buildBoneMap` in `retarget.js`): matching is
prefix-agnostic and case/punctuation-insensitive, so Mixamo (`mixamorigLeftArm`
/ `mixamorig:LeftArm`), Ready Player Me (bare `LeftArm`), and many Blender/UE
exports all resolve. Common synonyms are accepted too — `Arm`/`UpperArm`,
`UpLeg`/`UpperLeg`/`Thigh`, `ForeArm`/`Forearm`/`LowerArm`, and finger bones with
or without a `Hand` infix (`LeftHandIndex1` or `LeftIndex1`). The GLB must include
**finger and leg bones** or it is rejected and the app stays mannequin-only.
Untextured rigs are also given matte, non-metallic skin/cloth materials so they
don't look like shiny plastic.

> Note on the bundled avatar: Ready Player Me's live model CDN
> (`models.readyplayer.me` / `api.readyplayer.me`) was **unreachable** when this
> build was assembled — it returns `NXDOMAIN` even from public DNS-over-HTTPS
> resolvers (Google / Cloudflare). The bundled human is therefore a genuine Ready
> Player Me avatar mirrored in the three.js examples
> (`examples/models/gltf/readyplayer.me.glb`), fetched over `raw.githubusercontent.com`.

### Posture

The neutral/idle stance matches the mannequin exactly (spine upright, head level,
shoulders relaxed, arms hanging at the sides, feet flat at `y=0`, facing `+Z`).
This is enforced by the anatomical bone-axis described above; an earlier build
folded the human forward at the hips because a multi-child joint (the Hips parent
both legs *and* the spine) had its axis inferred from the longest child (a leg),
which the rest-correction then rotated to vertical. Retarget fidelity is validated
numerically (bone-direction error vs. the canonical rig across every
`CALIBRATION_POSE`) — see `scripts/glbtools/`.

## Motion skills

Atomic, composable motion primitives live in **`.cursor/skills/`** — `move-arm`,
`move-hand-and-fingers`, `move-leg`, `move-head-and-neck`, `move-torso`, `walk`,
`turn-and-face`, `sit-and-stand`, and `balance-and-posture`. Each `SKILL.md`
documents the exact joint names and calibrated example angles for one body region.
`server/skills.js` loads them and `brainPrompt.js` injects the relevant ones into
every prompt, so the brain composes complex commands ("point up" = arm + fingers)
from reliable building blocks. `cursor-agent` also auto-discovers these skills.

## Testing

A headless end-to-end test drives the real production server with software WebGL,
checks the console, screenshots the pipeline (default → arm raise → finger pose →
body switch → one real brain command), and asserts the character renders and moves:

```bash
npm run build && npm start           # in one terminal
node scripts/e2e.mjs                 # in another → writes screenshots/0*.png
node scripts/test-brain.mjs "wave"   # quick standalone brain round-trip check
```

(`scripts/` uses Playwright + Chromium: `npm i -D playwright && npx playwright install chromium`.)

## Troubleshooting

- **Mic does nothing / "mic error"** — voice needs Chrome and microphone
  permission (and a secure context: `localhost` is fine). Click the mic and allow
  access; otherwise just type. Other browsers show
  "voice not supported — use the text box".
- **Commands take a long time** — expected: the default Opus model thinks for
  tens of seconds. Watch the HUD timer, or switch to a faster `BRAIN_MODEL`
  (see above).
- **"error — is the API server running?"** — start the backend: `npm run dev`
  (dev) or `npm start` (prod). Confirm `curl http://localhost:8787/api/health`.
- **Replies say "(brain offline)"** — `cursor-agent` isn't installed/logged in or
  errored; the deterministic fallback handled the command. Run `cursor-agent status`.
- **"Realistic human" toggle is disabled** — the GLB failed to load or lacks
  finger/leg bones; the app runs mannequin-only. Check the console for the
  `[CharacterHuman]` skeleton report.

## Project layout

```
index.html             canvas + boot screen
src/
  main.js              wires the whole pipeline (+ window.slavex debug handles)
  config.js            API_BASE, COMMAND_TIMEOUT_MS
  protocol.js          Action schema + normalizeAction()            [CONTRACT]
  character/
    rig.js             joints, rest pose, calibration, convention   [CONTRACT]
    CharacterManager.js holds + drives both bodies as one
    CharacterMannequin.js  generated articulated mannequin (default)
    CharacterHuman.js   loads + drives the rigged GLB
    retarget.js         canonical-pose → GLB skeleton retargeting
    PoseEngine.js       interpolation, walk cycle, look-at, idle
    Character.js        back-compat shim (re-exports)
  scene/
    SceneManager.js     renderer, camera, lights, IBL, post-FX, loop
    Apartment.js        furnished apartment + named nav locations
    materials.js        PBR material / geometry / texture library
  voice/Voice.js        Web Speech API wrapper
  ui/Hud.js             on-screen overlay (mic, input, body toggle, log)
server/
  index.js              Express: /api/health, /api/command, static dist in prod
  brain.js              think(): cursor-agent + deterministic fallback
  brainPrompt.js        builds the brain prompt
  skills.js             loads .cursor/skills/*/SKILL.md
public/models/human.glb realistic-human asset (Ready Player Me avatar)
scripts/                e2e.mjs (headless test) + test-brain.mjs
  glbtools/             inspect.mjs / calibrate.mjs / shoot.mjs (rig + posture QA)
```
