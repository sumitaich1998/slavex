# slavex — Architecture

> A humanoid stands in a furnished 3D apartment in your browser. You speak or type
> **any** natural-language command and he does it. An open-source, BYO-key
> **"slave-agent"** brain (a provider-agnostic LLM client) translates language into a
> structured JSON **Action**, and the frontend `PoseEngine` grounds and animates the
> body. The same app drops you into **immersive VR** or places the man in your **real
> room in mixed reality** on a Quest 3 (WebXR).

This document is the deep, end-to-end map of how slavex works: the command loop,
the frontend/backend split, the module map, the data contracts (the rig + the
Action schema), the motion engine (collision, pathfinding, posture, grounding,
surfaces), the slave-agent brain (providers, browser-vs-node, proxy, settings, skill
bundling), the WebXR VR/MR layer, the skill loader (progressive disclosure), and the
state-memory/persistence layer.

**Companion docs**

- [`README.md`](README.md) — install, run, use.
- [`docs/brain.md`](docs/brain.md) — the slave-agent brain, providers, BYO-key + the full Action schema.
- [`docs/vr-mr.md`](docs/vr-mr.md) — the Quest 3 VR/MR guide + on-device test checklist.
- [`docs/rig.md`](docs/rig.md) — the 51-joint rig + posture/grounding/surfaces reference.
- [`docs/skills.md`](docs/skills.md) — the skill system + a skill-authoring guide.
- [`docs/commands.md`](docs/commands.md) — a large catalog of example commands.

---

## 1. The big picture

slavex is a small, dependency-light app with a deliberately sharp separation of
concerns:

- **Frontend** (Vite + [Three.js](https://threejs.org) `0.184`, ES modules) — renders
  the apartment and the body, captures voice/text/VR input, runs the **slave-agent**
  brain (the LLM call happens in the browser by default), drives the **`PoseEngine`**
  that turns Actions into grounded, collision-aware motion, and owns the **WebXR**
  VR/MR session.
- **The brain** (`src/agent/`, shared) — the **slave-agent**: a portable,
  provider-agnostic, OpenAI-compatible **BYO-key** LLM client. `think(text, state,
  settings)` builds the prompt, calls the user's LLM, extracts a JSON **Action**, and
  falls back deterministically. It runs **unchanged in the browser and in Node**.
- **Backend** (Express `5`, ES modules) — `GET /api/health` plus a thin
  `POST /api/command` **proxy** that runs the *same* slave-agent core server-side (so
  PC users can keep their key off the page / dodge browser CORS). **No `cursor-agent`
  spawn.** In production it also statically serves the built SPA.
- **Shared contracts** — two files are the *locked* interface across all halves:
  `src/protocol.js` (the Action schema + `normalizeAction`) and
  `src/character/rig.js` (the skeleton, the rotation convention, calibration poses).

```mermaid
flowchart LR
  subgraph Browser["Browser (frontend)"]
    V["Voice / Text / VR<br/>(InputManager)"]
    M["main.js<br/>runCommand()"]
    AG["slave-agent<br/>think() (src/agent/*)"]
    SKB["skills.json<br/>(in-memory catalog)"]
    PE["PoseEngine"]
    CM["CharacterManager<br/>mannequin | human"]
    SC["SceneManager<br/>+ Apartment"]
    XR["XRManager<br/>(VR / MR)"]
    LS[("localStorage<br/>state + settings")]
  end

  subgraph Providers["Your LLM (BYO-key)"]
    LLM["OpenAI · Anthropic · OpenRouter<br/>Groq · Ollama · custom"]
  end

  subgraph Server["Node server (optional proxy + static host)"]
    API["Express<br/>/api/health · /api/command"]
    BR["server/brain.js<br/>think() (same core)"]
    FS["server/skillsFs.js<br/>(.cursor/skills/*)"]
  end

  V -->|"{ text }"| M
  M -->|"{ text, state, settings }"| AG
  SKB --> AG
  AG -->|"direct call (default)"| LLM
  AG -.->|"useProxy (PC)"| API
  API --> BR
  BR --> FS
  BR -->|"same core"| LLM
  LLM -->|"JSON Action text"| AG
  AG -->|"Action (normalized)"| M
  M --> PE
  PE --> CM
  CM --> SC
  XR <--> SC
  M <-->|persist / restore| LS
```

---

## 2. The end-to-end command loop

A single command travels through nine well-defined stages. The numbers below map
directly to the source.

1. **Capture.** Any input source — mic (`Voice`, Web Speech), the `Hud` text box, or
   a VR controller / in-headset keyboard — goes through the unified `InputManager`,
   whose `onCommand` calls `runCommand(text)` in `src/main.js`.
2. **Snapshot state.** `runCommand` builds the `state` from
   `poseEngine.getStateSummary()` (the live body snapshot) **plus** the rolling
   `commandHistory` (last 6 turns).
3. **Think.** `runCommand` calls `think(text, state, settings, opts)`
   (`src/agent/agent.js`) **in the browser**, guarded by a client `AbortController`
   (`COMMAND_TIMEOUT_MS`, 120 s). `settings` is the BYO-key config.
4. **Build the prompt.** `think` → `buildMessages(text, state, skills)`
   (`src/agent/prompt.js`) assembles the OpenAI-style chat: the rotation convention,
   the exact joint names, the Action schema, worked calibration examples, the
   relevant **motion skills** (progressive disclosure over the in-memory
   `skills.json` catalog), the available locations, and the current body state.
5. **Call the LLM.** By default `callLLM` (`src/agent/providers.js`) calls the user's
   provider **directly** with their key. If `settings.useProxy` is on (PC), `think`
   instead POSTs `{ text, state, settings }` to `POST /api/command`, where
   `server/brain.js` runs the *same* core (and may use server-side `LLM_*` keys).
6. **Extract + validate.** `extractAction()` strips code fences / slices the first
   balanced `{…}` from the model text, then `normalizeAction()` (`src/protocol.js`)
   guarantees a safe Action. On **any** failure (no key, network/CORS, HTTP error,
   unparseable output) it returns the deterministic keyword **fallback** —
   `think()` never throws.
7. **(Proxy only) Respond.** When proxied, `server/index.js` replies `{ action }`
   and logs a one-line summary + latency; the client `normalizeAction()`s it again.
8. **Apply.** `poseEngine.apply(action)` schedules the motion (pose tween, sequence,
   walk + path-plan, posture grounding, look-at). The turn is pushed to
   `commandHistory` and the whole state is persisted (debounced) to `localStorage`.
9. **Animate.** The render loop (`SceneManager.start`, via
   `renderer.setAnimationLoop`) calls `characterManager.update(dt)` then
   `poseEngine.update(dt)` every frame, slerping the pose, running the procedural
   walk cycle, resolving collisions, applying look-at and idle "life", and writing
   the result to the active body.

```mermaid
flowchart TD
  A["Input: voice / text / VR<br/>(InputManager.onCommand)"] --> B["main.runCommand(text)"]
  B --> C["state = getStateSummary() + history"]
  C --> D["think(text, state, settings)<br/>(src/agent/agent.js)"]
  D --> E["buildMessages() — convention, joints,<br/>schema, examples, skills, state"]
  E --> F{"settings.useProxy?"}
  F -->|"no (default)"| G["callLLM() — direct to your provider"]
  F -->|"yes (PC)"| P["POST /api/command<br/>server runs the same core"]
  P --> G
  G --> H{"parseable JSON Action?"}
  H -->|yes| I["extractAction() +<br/>normalizeAction()"]
  H -->|"no / network / error"| J["fallback(text, state)<br/>(deterministic keywords)"]
  I --> L["poseEngine.apply(action)"]
  J --> L
  L --> M["pushHistory + persistState (localStorage)"]
  L --> N["render loop: poseEngine.update(dt)"]
  N --> O["CharacterManager writes joints<br/>(mannequin + human)"]
```

> **Latency note.** There is no fixed reasoning model anymore — latency is whatever
> the provider/model you pick takes (a small model answers in ~1–4 s). The HUD shows
> a live "thinking…" status; each LLM call has a 60 s timeout and the client aborts
> the whole command at `COMMAND_TIMEOUT_MS` (120 s), so the pipeline never hangs.
> See [`docs/brain.md`](docs/brain.md#latency).

---

## 3. Module map

```
index.html               canvas + boot screen
vite.config.js           dev server :5173, proxies /api -> :8787
src/
  main.js                entry: wires the whole pipeline + window.slavex handles
  config.js              API_BASE (''), API_PORT (8787), COMMAND_TIMEOUT_MS (120s)
  protocol.js            Action schema + normalizeAction()              [CONTRACT]
  agent/                 the portable "slave-agent" brain (browser AND node)
    agent.js             think(): direct LLM or proxy; extract + normalize; fallback
    providers.js         OpenAI-compatible client + presets (openai/anthropic/…)
    settings.js          BYO-key settings model (localStorage slavex.settings)
    prompt.js            buildMessages()/buildSystemPrompt() (ported, FS-free)
    skills.js            PURE catalog: parse, select, expand, buildCatalog (no FS)
    fallback.js          deterministic keyword interpreter (rig data only)
  character/
    rig.js               51 joints, rest pose, calibration, convention  [CONTRACT]
    CharacterManager.js  holds + drives BOTH bodies as one
    CharacterMannequin.js generated articulated mannequin (default body)
    CharacterHuman.js    loads + drives a rigged GLB (Ready Player Me)
    retarget.js          canonical-pose -> arbitrary GLB skeleton retargeting
    PoseEngine.js        interpolation, walk cycle, collision, posture, look-at, idle
    Character.js         back-compat shim (re-exports the above)
  scene/
    SceneManager.js      renderer, camera, OrbitControls, lights, IBL, post-FX,
                         setAnimationLoop + XR render hooks (composer bypass)
    Apartment.js         furnished apartment + named nav locations + surfaces
    nav.js               LAYOUT, colliders, doorways, rooms, NavGrid (A*), resolveCollision
    materials.js         PBR material / geometry / texture library
  xr/                    WebXR VR / MR (Quest 3)
    XRManager.js         session entry/exit, VR locomotion, MR hit-test/anchors/placement
    XRMenu.js            in-headset wrist command panel + in-VR keyboard
    Panel3D.js           canvas-textured, raycast-by-UV 3D UI panel
  input/InputManager.js  unifies voice + text + VR controller/keyboard -> onCommand
  voice/Voice.js         Web Speech API wrapper (push-to-talk + continuous)
  ui/
    Hud.js               on-screen overlay (mic, text input, body toggle, log)
    SettingsScreen.js    BYO-key startup/settings modal (provider/model/key/proxy)
server/
  index.js               Express: /api/health, /api/command (proxy), static dist in prod
  brain.js               think(): runs the shared src/agent core + server LLM_* env
  skillsFs.js            Node-only: reads .cursor/skills/*/SKILL.md (shared parser)
scripts/
  build-skills.js        prebuild: bundle .cursor/skills/* -> public/skills.json
  e2e.mjs                headless Playwright smoke + visual test
  test-brain.mjs         brain round-trip check (think())
.cursor/skills/          951 agentskills.io motion skills (atomic + composite)
public/
  skills.json            prebuilt skill catalog the browser fetches at boot
  models/human.glb       realistic-human asset
```

### Dependency direction

- `protocol.js` imports **only** `rig.js` (`JOINT_NAMES`) — it is the lowest shared
  layer, importable from both the browser and Node.
- `rig.js` is **pure data + a convention string**; it imports nothing and pulls in
  no Three.js. The brain prompt (`src/agent/prompt.js`), the fallback
  (`src/agent/fallback.js`), and the renderer (`CharacterMannequin.js`,
  `PoseEngine.js`, `retarget.js`) all build on it.
- `src/agent/*` is **portable**: `agent.js`, `providers.js`, `prompt.js`,
  `skills.js`, and `fallback.js` use only `fetch`/`AbortController` + rig data — no
  filesystem, no DOM, no Three.js — so the identical code runs in the browser and in
  Node. The host supplies the skill array (browser: `skills.json`; Node:
  `server/skillsFs.js`), both via the **same** `parseSkill()`.
- `nav.js` is **pure** (no Three.js, no DOM), so it is safe to import in Node for
  deterministic tests and in the `PoseEngine` without dragging in WebGL.
- The server imports `src/agent/*`, `src/protocol.js`, and `src/character/rig.js`
  directly — the brain and the contracts are genuinely shared code, not duplicated.

---

## 4. Frontend vs backend

### Frontend (`src/`)

The browser owns everything visual and everything *physical*:

- **Rendering** — `SceneManager` configures a modern real-time pipeline: ACES
  filmic tone mapping, sRGB output, PCF soft shadows, a warm directional "sun"
  through the windows, hemisphere + ambient fill, `RoomEnvironment` IBL, and an
  `EffectComposer` chain (`RenderPass → GTAOPass → UnrealBloomPass → OutputPass`).
  Its `start(updateFn)` runs the `requestAnimationFrame` loop, calling `updateFn(dt)`
  (game logic) before `controls.update()` and `composer.render()`.
- **The world** — `Apartment` builds a furnished, open-plan apartment from Three.js
  primitives and exposes a *locked* contract: `object3D`, `locations`, `colliders`,
  `surfaces`, `walkableBounds`. Colliders and standable surfaces are **measured off
  the actual meshes** at build time, so collision/grounding can never drift from
  what is drawn.
- **The body** — `CharacterManager` owns two interchangeable bodies and the
  `PoseEngine` drives them through one model-agnostic interface.
- **The brain** — `src/agent/*` (the slave-agent) runs the LLM call **in the
  browser** by default. The skill catalog is fetched once from `/skills.json` and
  installed in-memory.
- **WebXR** — `XRManager` (`src/xr/*`) owns the VR/MR sessions and drives the scene
  through `SceneManager`'s render hooks.
- **Input + memory** — `InputManager` (`src/input/`) unifies all command sources
  (voice, text, VR), and the `Hud`, the `SettingsScreen`, the command pipeline, and
  the `localStorage` state/settings blobs are wired in `main.js`.

### Backend (`server/`)

The server is intentionally thin: an **optional proxy** around the same brain core,
plus (in production) a static host for the built SPA. It is **stateless** — it spawns
no external process.

- `GET /api/health` → `{ ok: true }`.
- `POST /api/command` with `{ text, state, settings }` → `{ action }`. It runs the
  shared `src/agent` `think()` server-side, merging the client's forwarded settings
  over the server's own `LLM_PROVIDER` / `LLM_BASE_URL` / `LLM_MODEL` / `LLM_API_KEY`
  env (forwarded fields win; `useProxy` is forced off). Permissive CORS lets a
  direct `:5173` → `:8787` call work even unproxied.
- In production, if `dist/index.html` exists, it serves `dist` statically with an
  SPA fallback. In dev, the Vite dev server (`:5173`) serves the SPA and proxies
  `/api` → `:8787`.

The proxy exists so PC users can keep their key off the page / dodge browser CORS, or
hold the key entirely server-side via the `LLM_*` env vars. A headset typically calls
its LLM directly (no proxy). See [`docs/brain.md`](docs/brain.md#proxy).

---

## 5. Data flow & the two contracts

Everything hinges on two shared data contracts. Get these right and the rest
composes cleanly.

### 5.1 The rig (`src/character/rig.js`)

The single source of truth for the skeleton — see [`docs/rig.md`](docs/rig.md) for
the full reference. In brief:

- **51 joints** in parent-before-child order: torso/head (`Hips, Spine, Chest,
  Neck, Head`), two arms (`{Side}Shoulder/UpperArm/Forearm/Hand`), two legs
  (`{Side}UpLeg/Leg/Foot/Toe`), and **30 finger joints**
  (`{Side}{Thumb|Index|Middle|Ring|Pinky}{1|2|3}`).
- **Rotation convention** — a *pose* is `{ jointName: [x, y, z] }` in **absolute
  local euler degrees**, applied `XYZ`. The value **replaces** the joint's current
  local rotation (it is not added to rest); omit a joint to leave it untouched.
  Each joint's local **+Y points down the bone** toward its primary child. The
  character stands at the origin facing world **+Z** (`+X` = its right, `+Y` = up).
- **`REST_POSE`** and **`CALIBRATION_POSES`** (`tpose`, `arms_up`, `wave_right`,
  `point_down_left_index`, `sit`) are the ground-truth worked examples reused by
  the brain prompt, the fallback, and the renderer.

### 5.2 The Action schema (`src/protocol.js`)

The brain emits an **Action**; the `PoseEngine` consumes it. `normalizeAction()`
is the single validation boundary — permissive about input shape, but it
**guarantees a safe, well-formed Action out and never throws**.

| Field | Type | Meaning |
|---|---|---|
| `say` | `string` | A short line the character "says" (≤ 400 chars). |
| `durationMs` | `number` | Transition time. **Required in output**; clamped `100..12000`, default `800`. |
| `posture` | `string` | A physical posture the engine **grounds** — one of `stand, standOn, sit, sitFloor, kneel, crouch, lieBack, lieFront, lieSide`. |
| `pose` | `{ [joint]: [x,y,z] }` | Absolute local euler degrees; unknown joints dropped, angles clamped `±180`. |
| `sequence` | `{ loop, frames[] }` | Keyframed animation. `loop`: `true` (forever) or `N` (`0..1000`). Each frame `{ t: 0..1, pose?, root? }`. |
| `moveTo` | `{ target?, x?, z?, faceDeg? }` | Walk to a named place/surface, or to an `x,z` point. |
| `root` | `{ x?, y?, z?, faceDeg? }` | Move/turn the whole body; `y<0` lowers (ad-hoc dips without a posture). |
| `lookAt` | `[x,y,z]` | A world point to aim the head/neck at. |

Full per-field semantics, examples, and the normalization rules are in
[`docs/brain.md`](docs/brain.md#action-schema).

---

## 6. The motion engine (`src/character/PoseEngine.js`)

The `PoseEngine` is the heart of the frontend. Its public API is tiny and stable:

```js
new PoseEngine(character, locations, { colliders, bounds, surfaces })
engine.apply(action)        // accept a raw or normalized Action
engine.update(dt)           // call every frame (dt in seconds)
engine.getStateSummary()    // compact live state for the brain
engine.serialize() / engine.restore(blob)   // localStorage round-trip
```

It talks to the body **only** through the canonical interface
(`object3D`, `setCanonicalRotation(name,[x,y,z])`, `hasJoint(name)`), so it is
fully body-agnostic. Internally it composes several subsystems, all of which are
guarded so `apply()` and `update()` never throw.

### 6.1 Pose interpolation

The base pose is interpolated **per joint via quaternion slerp** (gimbal-safe;
Three picks the shortest arc), eased with `smoothstep`. Interpolation is
recomputed from fixed endpoints each frame, so there is no drift. A **partial-pose
merge** means an Action that names only a few joints retargets *only* those — every
other joint holds its current target. Each frame the base pose is copied into an
output buffer and overlays are composed on top (so overlays can never accumulate
into the base).

### 6.2 Procedural walk cycle

When locomotion is active, a procedural gait is **overlaid** on the base pose:
contralateral thigh/knee swing, counter-swinging arms, shoulder/pelvis
counter-rotation, a slight pelvic list, and a small vertical bob. The gait phase is
advanced by the **actual ground distance traveled** (`STRIDE_LENGTH`), so the feet
don't skate, and the body turns to face its travel direction.

### 6.3 Collision + pathfinding (`src/scene/nav.js`)

The body is modeled as a **circle of radius `0.25 m`** in the XZ plane.

- **Pathfinding** — `NavGrid` builds an occupancy grid (cell `0.1 m`) with
  obstacles inflated by the body radius, then runs **8-way A\*** with corner-cut
  prevention, line-of-sight path smoothing, and nearest-free-cell snapping for
  blocked endpoints. This routes the body **around furniture and through
  doorways**; unreachable goals route to the closest reachable cell.
- **Per-frame safety net** — after *every* motion source has moved the root
  (path-follow, a root tween, or a sequence's per-frame root), `_constrainRoot()`
  pushes the body out of every solid via `resolveCollision` (circle-vs-AABB,
  shallowest-axis push → natural **wall sliding**) and clamps it to the walkable
  floor. **Walls are always solid and resolved last** (furniture can't shove the
  body through a wall); **furniture becomes soft** while settling/resting on it.
- **Anti-tunnel sweep** — the constraint advances the *committed* position by the
  motion source's *intended* per-frame delta and **sub-steps** it (smaller than the
  thinnest wall) so a fast tween can never skip across a thin wall; a single-frame
  jump larger than `0.75 m` is treated as a teleport/placement (resolve the
  destination only).

### 6.4 Posture state-machine, grounding & surfaces

This is what keeps the body obeying basic mechanics — **no levitation, no
clipping** — for any posture. Full detail (the measured `RISE` constants, surface
anchors, etc.) lives in [`docs/rig.md`](docs/rig.md#postures), but the engine model is:

- **Postures** — the closed set `stand, standOn, sit, sitFloor, kneel, crouch,
  lieBack, lieFront, lieSide`. Each has a `POSTURE_DEFS` entry: a partial pose
  overlay (applied on top of REST so prior postures clear), a root `pitch`/`roll`
  (for lying), a `contact` rule, and a measured `rise`.
- **Grounding** — `root.y` is *derived* so the lowest contact rests exactly on its
  support top. `feet` → feet on the support; `pelvis` → pelvis on a seat;
  `lowest` → the posture's measured `RISE` lands its lowest body point on the
  support. The support is the **floor** (top `y=0`) by default, or a named
  **surface's** measured top when `moveTo.target` points at one.
- **The state-machine** — the engine **never translates while seated/lying/on a
  raised surface**. A move requested in those postures first **stands up in place**
  (`STANDUP_MS`), then runs the deferred walk; the first steps smoothly carry the
  body out of the furniture it was resting on. A walk that ends at a sit/lie/stand
  surface **settles on arrival** (drop onto a seat / lie flat / step onto a top),
  never in mid-air.
- **Surfaces** — `Apartment` measures occupiable tops off the meshes and reports
  them in `state.surfaces` as `{ name, kind: 'stand'|'sit'|'lie', topHeight, x, z }`.
  Examples: `tableTop`, `counterTop`, `islandTop`, `deskTop`, `bedTop`,
  `couchSeat`, `diningChair`, `bedLie`.

### 6.5 Look-at & idle "life"

`lookAt` aims the head + neck at a world point as a **clamped additive bias** (so it
cooperates with, rather than overrides, a pose-driven head rotation). When the body
is fully settled, a subtle idle overlay adds slow breathing and a weight shift so it
never looks frozen.

### 6.6 Live state summary (memory for the brain)

`getStateSummary()` produces the compact `state` sent with every command. It is the
body's **working memory**, kept bounded:

- `position {x,z}`, `faceDeg`, `room`, and a coarse `posture`
  (`standing/sitting/lying/walking/kneeling/crouching`) plus the exact
  `postureName` when known.
- `pose` — the **exact current angle of every non-rest joint** (capped at 24, most
  deviated first; a neutral body reports `{}` and `atRest: true`). This is what lets
  the brain do relative edits like "raise it higher" or "the other arm".
- `currentAction`, `lastSay`, `locations`, and the `seats`/`beds`/`surfaces`
  affordances.

---

## 7. The two bodies (`src/character/`)

Both bodies are driven by the **same canonical poses**, so switching is instant and
seamless.

```mermaid
flowchart TD
  PE["PoseEngine.setCanonicalRotation(name, [x,y,z])"] --> CM["CharacterManager"]
  CM -->|broadcast| MAN["CharacterMannequin<br/>(default, exact by construction)"]
  CM -->|broadcast| HUM["CharacterHuman<br/>(rigged GLB)"]
  MAN --> J1["THREE joint nodes<br/>(built from rig.js)"]
  HUM --> RT["retarget.js<br/>HumanRetargeter.apply()"]
  RT --> J2["GLB skeleton bones"]
  CM -->|setActive| VIS{"visible body"}
```

- **`CharacterManager`** — the single object the `PoseEngine`/`main.js` talk to. It
  holds a mannequin (always present) and a human (loaded async), implements the
  canonical interface, and **broadcasts `setCanonicalRotation` to both bodies every
  frame** so the hidden body stays in lock-step. `setActive('mannequin'|'human')`
  falls back to the mannequin if the human is unusable.
- **`CharacterMannequin`** (default) — builds the Three.js joint hierarchy
  *directly from `rig.js`* (each node carries its rest offset + rest euler), so
  every canonical rotation maps 1:1 to a node. It is **exact by construction** — the
  precision reference.
- **`CharacterHuman`** — loads a humanoid GLB (default `public/models/human.glb`, a
  Ready Player Me avatar), maps its skeleton to the canonical rig, and drives it via
  `retarget.js`. If the GLB fails to load or lacks finger/leg bones it reports
  `isUsable() === false` and the app runs mannequin-only.
- **`retarget.js`** — rotation-only retargeting. It auto-detects bone names
  (Mixamo / RPM / Blender / UE synonyms; prefix- and case-insensitive), bakes a
  one-time **rest correction** so the GLB's bones point exactly where the canonical
  bones point, then per-frame computes
  `deformation = posed · rest⁻¹` (canonical) and applies it to the corrected GLB
  rest. An anatomical primary-child map keeps multi-child joints (Hips, Chest, Hand)
  unambiguous so the neutral stance is reliably upright on any rig.

---

## 8. The slave-agent brain (`src/agent/*`)

The character's "brain" is the open-source, **provider-agnostic, BYO-key**
**slave-agent** — our replacement for the old `cursor-agent` CLI. The exact same
core runs **in the browser** (the default) and **in Node** (the optional proxy). See
[`docs/brain.md`](docs/brain.md) for the complete reference.

```mermaid
flowchart TD
  T["think(text, state, settings)"] --> CFG{"isConfigured?"}
  CFG -->|"no"| FB["fallback(text, state)"]
  CFG -->|"yes"| PX{"settings.useProxy?"}
  PX -->|"no (default)"| MSG["buildMessages() (prompt.js)"]
  MSG --> SK["skills: getSkillCatalog()<br/>(progressive disclosure)"]
  SK --> CALL["callLLM() (providers.js)"]
  CALL --> EX["extractAction()"]
  EX -->|"ok"| NZ["normalizeAction()"]
  EX -->|"fail"| FB
  PX -->|"yes (PC)"| PROXY["POST /api/command<br/>server/brain.js -> same core"]
  PROXY -->|"ok"| NZ
  PROXY -->|"fail"| FB
  FB --> NZ
  NZ --> OUT["Action"]
```

- **`think()`** (`agent.js`) — `think(text, state, settings, opts)` never throws. It
  routes to `thinkDirect()` (call the LLM here) or `thinkViaProxy()` (POST to the
  Express proxy), extracts the Action, normalizes it, and falls back deterministically
  on any error. See [the loop](#2-the-end-to-end-command-loop).
- **Providers** (`providers.js`) — one OpenAI-compatible `callLLM()` with presets for
  **openai, anthropic, openrouter, groq, ollama, custom**. OpenAI-style backends use
  `POST {baseURL}/chat/completions` with a `Bearer` key; Anthropic uses
  `POST {baseURL}/v1/messages` (`x-api-key` + the direct-browser-access header). The
  key is sent **only** in the auth header — never logged, never in a URL.
- **Settings** (`settings.js`) — the BYO-key model
  `{ provider, model, apiKey, baseURL, useProxy }`, persisted in `localStorage`
  (`slavex.settings`). `isConfigured()` decides whether to attempt a live call vs. the
  fallback (and whether the first-run `SettingsScreen` appears).
- **Prompt construction** (`prompt.js`) — `buildMessages(text, state, skills)`
  assembles the role, the `CONVENTION`, the exact `JOINT_NAMES`, the Action JSON
  schema, worked examples derived from `CALIBRATION_POSES`, the **skills section**
  (catalog + relevant bodies), the available locations, and the live `state`. It
  demands **one minified JSON object**. It is FS-free — it takes the skill array as
  input — so it runs in the browser.
- **JSON extraction** (`agent.js`) — `extractAction()` strips a code fence, then
  `parseJsonLoose()` tries `JSON.parse` and falls back to `sliceBalancedJson()` (the
  first balanced `{…}` substring, string-/escape-aware), then `normalizeAction()`.
- **Fallback** (`fallback.js`) — on any failure (no key, network/CORS, HTTP error,
  unparseable output), `fallback(text, state)` returns a deterministic,
  keyword-matched Action (sit / stand / t-pose / arms-up / wave / point / walk /
  raise-arm / shrug), prefixed `(brain offline)`. It is pure (rig data only), so it
  is identical in the browser and Node, and is also the **"Play offline"** path.
- **The proxy** (`server/brain.js`, `server/index.js`) — runs the same `think()`
  server-side, merging client settings over the server's `LLM_*` env (forwarded
  fields win; `useProxy` forced off), and serves the SPA in production.

> **No session id, no spawn.** Cross-command continuity comes entirely from the
> client-supplied `state` (the exact current pose) + the rolling `history`, so
> relative requests ("raise it higher", "now the other arm") work without any
> server-side session — see [State memory](#10-state-memory--persistence).

---

## 9. The skill loader — progressive disclosure (`src/agent/skills.js`)
<a id="9-the-skill-loader--progressive-disclosure-serverskillsjs"></a>

The brain's motion vocabulary is **951 skills** in `.cursor/skills/<name>/SKILL.md`
(agentskills.io format). The loader makes a large library make the brain **more
accurate without making it slower** — see [`docs/skills.md`](docs/skills.md) for the
full system + authoring guide.

The selection/catalog logic lives in the **portable, FS-free** `src/agent/skills.js`
(an in-memory registry: `setSkillCatalog()` / `getSkillCatalog()`). The skill array
is supplied by the host, both via the **same** `parseSkill()`:

- **Browser** — at boot, `main.js` fetches the prebuilt **`/skills.json`** (written
  by [`scripts/build-skills.js`](scripts/build-skills.js) at `predev`/`build`) and
  installs it. Bundling 951 files into one JSON is far lighter than inlining their
  bodies into the JS.
- **Node** — `server/skillsFs.js` reads `.cursor/skills/*/SKILL.md` from disk
  (cached; `BRAIN_SKILLS_NOCACHE=1` to disable while authoring).

```mermaid
flowchart TD
  JSON["public/skills.json<br/>(browser, fetched at boot)"] --> REG["setSkillCatalog()"]
  DISK["server/skillsFs.js<br/>(node, reads .cursor/skills/*)"] --> REG
  REG --> ALL["getSkillCatalog()<br/>(951 skills)"]
  CMD["user command + state"] --> SEL["selectSkills(text)<br/>score every skill"]
  ALL --> CAT["buildCatalog(all)<br/>EVERY skill, bounded (T1..T4)"]
  ALL --> SEL
  SEL --> TOP["top ≤5 primary bodies<br/>(score ≥ MIN_SCORE)"]
  TOP --> EXP["expandSubskills()<br/>atomic building blocks of composites"]
  CAT --> SECTION["SKILLS section"]
  TOP --> SECTION
  EXP --> SECTION
  ALWAYS["balance-and-posture<br/>(always-on, reserved)"] --> SECTION
  SECTION --> PROMPT["buildMessages() — bounded < ~22k chars"]
```

Two layers keep the prompt bounded no matter the library size:

1. **The catalog (always-on).** Every skill is listed so the model knows the full
   vocabulary and can compose freely. `buildCatalog()` is hard-capped at
   `CATALOG_BUDGET` (≈ 6000 chars) and **degrades gracefully** through four tiers
   (rich `name [category]: description` → `name [category]` → grouped-by-category →
   per-category cap with `…+N more`) so even at 900+ skills every category survives.
2. **The bodies (relevant only).** `selectSkills()` ranks the whole library by
   token overlap (name, category, description, curated triggers, with light
   stemming) and injects the **full body of only the top ≤5** that clear
   `MIN_SCORE`, **plus** the **atomic subskills** those composites declare (resolved
   one level deep by `expandSubskills`). The whole injected set is capped by count
   (`MAX_BODY_SKILLS = 8`) **and** characters (`BODY_BUDGET = 9000`), with the
   always-on `balance-and-posture` modifier reserved a slot.

Skills are **atomic** (single-responsibility building blocks: `move-arm`,
`move-leg`, `walk`, `balance-and-posture`, …) or **composite** (dances, sports,
exercises, whole-body gestures, navigation) that declare their building blocks via
a `subskills:` frontmatter list. There are 14 atomics and ~937 composites.

---

## 10. State memory & persistence

slavex remembers two complementary kinds of state so relative commands work and a
refresh resumes exactly where you left off.

- **Live working memory (per command).** `getStateSummary()` reports the exact
  current pose, posture, position, facing, room, affordances, and recent
  `currentAction`/`lastSay`. `main.js` adds a rolling `commandHistory` of the last
  **6** turns (`{ cmd, result }`). Together these go to the brain every turn, so
  "do that again", "undo", "raise it higher", and "the other arm" have full context.
- **Persistence (across reloads).** On every applied action, `main.js` writes a
  debounced (`250 ms`) blob to `localStorage` under `slavex.state`:
  `{ v, engine: poseEngine.serialize(), history, body, ts }`. `serialize()` captures
  the non-rest joints (rest joints implied), the full root transform (incl.
  `pitchDeg`/`rollDeg`), and the canonical `postureName`. On boot, `restoreState()`
  applies it **instantly** via `poseEngine.restore()` **before** the first frame, so
  there is no flash of the default rest pose. The active body is persisted
  separately under `slavex.body`. `window.slavex.resetState()` wipes it.

---

## 11. Running it (recap)

| Mode | Command | URLs |
|---|---|---|
| Dev | `npm run dev` | SPA `:5173` (proxies `/api` → `:8787`), API `:8787` |
| Prod | `npm run build && npm start` | everything on `:8787` |

Both `dev` and `build` first run `scripts/build-skills.js` (the `predev` hook /
`build` step) to regenerate `public/skills.json`.

Key environment variables (all optional): `PORT` (default `8787`); the server-side
BYO-key proxy config `LLM_PROVIDER` / `LLM_BASE_URL` / `LLM_MODEL` / `LLM_API_KEY`;
`CHARACTER_GLB` (override the human avatar); `BRAIN_SKILLS_NOCACHE` (disable the
Node skill cache). The brain key is normally supplied by the user in the browser
(BYO-key), so **no env var is required** — and the app runs even with no key at all
(the deterministic fallback / "Play offline" keeps the pipeline alive). For
**VR/MR**, serve over **HTTPS/localhost** (see [`docs/vr-mr.md`](docs/vr-mr.md)).
See [`README.md`](README.md) for full setup.

---

## 12. WebXR — VR & MR (`src/xr/`)

The same app runs in **immersive VR** (you, inside the virtual apartment at 1:1
scale) and **passthrough MR** (only the man, placed in your **real room**) on a Quest
3 and other WebXR headsets. The full on-device guide is
[`docs/vr-mr.md`](docs/vr-mr.md); this is the architecture.

### The single render loop (composer bypass)

`SceneManager.start()` uses **`renderer.setAnimationLoop`**, *not*
`requestAnimationFrame` — this is required for WebXR, because once a session is
presenting, three drives this same callback from the `XRSession`'s frame loop and
passes the live `XRFrame`. The one loop serves both worlds via two flags:

- **`setXRRendering(on)`** — in a session, render the scene **directly**
  (`renderer.render`) instead of through the `EffectComposer` (post-processing passes
  don't work in WebXR). `OrbitControls` are inert (the headset drives the camera).
- **`onXRFrame(fn)`** — registers a per-frame hook invoked with `(dt, XRFrame)` while
  presenting, run **before** the game update so XR placement/locomotion settle before
  the `PoseEngine` reads positions. Returns an unsubscribe fn.

`_resize()` is a no-op while `renderer.xr.isPresenting` (the XR compositor owns the
buffer size) and resumes normal sizing on exit. The renderer is created with
`alpha: true` so the Quest compositor can show the real room behind the man in MR;
this is invisible in 2D/VR (the scene background is opaque).

```mermaid
flowchart TD
  subgraph Loop["SceneManager.setAnimationLoop((t, frame) => …)"]
    HK["onXRFrame hook (dt, XRFrame)<br/>— hit-test / controllers / locomotion"] --> UPD["updateFn(dt)<br/>characterManager + poseEngine"]
    UPD --> R{"_xrRendering?"}
    R -->|"yes (XR)"| RX["renderer.render() — composer bypass"]
    R -->|"no (2D)"| RC["composer.render() — post-FX"]
  end
```

### `XRManager` — sessions, VR locomotion, MR placement

`XRManager(sceneManager)` owns all WebXR concerns. It resolves the rest of the app
lazily from `window.slavex` at enter-time (so its only hard dependency is the
`SceneManager`):

- **Feature detection** — `init()` probes `navigator.xr.isSessionSupported` for
  `immersive-vr` and `immersive-ar`; `main.js` shows the "Enter VR" / "Enter MR"
  buttons only for supported modes (both hidden on a desktop with no headset).
- **VR** (`immersive-vr`, `local-floor`) — keeps the apartment visible, places a
  **player rig** (holding the XR camera + controllers) at a fixed stand spot, adds
  controller lasers (+ models via the lazily-imported `XRControllerModelFactory`,
  which pulls profiles from a CDN — laser-only fallback offline), and runs comfort
  **teleport** (left stick → aim a floor ring clamped to walkable bounds → release to
  commit) + **snap-turn** (right stick flick, 30°).
- **MR** (`immersive-ar`; required `local-floor`, optional `hit-test`, `anchors`,
  `plane-detection`, `mesh-detection`, `dom-overlay`) — clears the background
  (alpha 0), **hides the apartment**, reparents the character under an `xrPlacement`
  group with a soft **contact shadow**, and snapshots/normalizes his pose. A
  **hit-test reticle** tracks real surfaces; a controller **`select`** places the
  group at the reticle (facing the user) and creates a best-effort **XR anchor** to
  keep him put; until placed, he's dropped ~1.5 m in front. The PoseEngine keeps
  driving him in the group's local frame, so he can still walk/sit relative to where
  you put him.
- **Toggle / exit** — `toggleMode()` ends one session and starts the other (VR ↔ MR);
  the `end` event restores the desktop camera/controls, the apartment visibility, the
  background, and the man's pre-MR pose.

### In-headset input (`XRMenu`, `Panel3D`) → `InputManager`

The headset UI routes **every** command through the unified `InputManager`, so a VR
command is identical downstream to a spoken/typed one (`onCommand → slave-agent →
PoseEngine`):

- **`Panel3D`** — a glassy panel painted on a `<canvas>` shown on a single
  `PlaneGeometry`; a controller laser raycast resolves the hit **from the UV** (no
  per-button meshes), keeping it cheap and crisp.
- **`XRMenu`** — builds the **wrist command panel** (attached to the left controller
  grip, head-locked fallback): 8 quick commands + **Speak** (push-to-talk voice),
  **Type**, **Switch** (VR↔MR), **Exit**; and an in-VR **QWERTY keyboard** (world-
  space, billboarded) for free text.
- **`InputManager`** — `submitCommand(text, source)` emits a VR command; an
  `openTextEntry()` dom-overlay `<input>` summons the **Quest system keyboard** in MR.
  Voice goes through the same Web Speech wrapper (availability is headset-dependent;
  it no-ops gracefully when unsupported).

### Ownership

`main.js` only constructs `new XRManager(scene)` and gates the two entry buttons on
support — the XR modules (`src/xr/*`), the input module (`src/input/`), and the
settings UI (`src/ui/SettingsScreen.js`) are self-contained behind locked interfaces,
so they evolve without touching the integration layer.
