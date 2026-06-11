# Changelog

All notable changes to this project are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.2.0] - 2026-06-09

The big upgrade: an **open-source brain** and **VR + mixed reality**.

### Added

- **WebXR VR + MR for Quest 3** (`src/xr/`). Enter immersive **VR** (the virtual
  apartment at 1:1 human scale, controller lasers, comfort **teleport + snap-turn**),
  or passthrough **MR** (`immersive-ar`) that hides the apartment and places **only
  the man** in your real room via a **hit-test reticle** + (optional) **XR anchors**
  (aim a controller and pull the trigger to place him), with a VR↔MR toggle and a
  clean exit. The 2D app shows support-gated "Enter VR" / "Enter MR" buttons.
- **In-headset command input** (`src/xr/XRMenu.js`, `src/xr/Panel3D.js`,
  `src/input/InputManager.js`): a wrist command panel (quick commands + push-to-talk
  Speak + Type + VR/MR Switch + Exit), an in-VR QWERTY keyboard, and an MR
  dom-overlay text field (Quest system keyboard) — all routed through the unified
  `InputManager` so a headset command is identical to a spoken/typed one.
- **Bring-your-own-key settings** (`src/ui/SettingsScreen.js`): a polished startup
  screen to pick a provider + model, paste your API key (show/hide), test the
  connection, set an advanced base URL / proxy, or **Play offline**. Reopenable via a
  gear button. The key stays in your browser (`localStorage` `slavex.settings`).
- **Browser skill bundling** (`scripts/build-skills.js`): a prebuild (npm `predev` /
  `build`) writes all 951 skills to `public/skills.json`, fetched once at boot so the
  brain's full motion vocabulary runs in the browser.

### Changed

- **Replaced the `cursor-agent` brain with the open-source, provider-agnostic
  "slave-agent"** (`src/agent/`). It is an OpenAI-compatible, BYO-key LLM client with
  presets for **OpenAI, Anthropic, OpenRouter, Groq, Ollama, and custom** endpoints.
  The same `think(text, state, settings)` core runs **in the browser** (direct LLM
  call, incl. Quest 3 WebXR) **and in Node**. It reuses the existing prompt builder,
  the 951-skill progressive-disclosure loader, the Action schema, and the
  deterministic fallback — so prompt quality and the Action/rig contracts are
  unchanged.
- **The backend `/api/command` is now a thin proxy** (`server/index.js`,
  `server/brain.js`) that runs the same `think()` server-side — no `cursor-agent`
  spawn. PC users can route through it (to dodge browser CORS / keep their key off the
  page) and it can use server-side env keys (`LLM_PROVIDER`, `LLM_BASE_URL`,
  `LLM_MODEL`, `LLM_API_KEY`). `GET /api/health` is unchanged.
- The render loop now runs via `renderer.setAnimationLoop` and **bypasses the
  EffectComposer inside an XR session** (post-processing can't run in WebXR); the 2D
  path is unchanged.

### Removed

- The proprietary **`cursor-agent` CLI dependency** and the `BRAIN_MODEL` /
  `BRAIN_TIMEOUT_MS` environment variables (model selection is now per-provider in
  the settings screen or via the server `LLM_*` env vars).

## [0.1.0] - 2026-06-09

Initial public release.

### Added

- Voice- and text-controlled 3D humanoid in a fully-furnished apartment (Three.js).
- LLM "brain" powered by the Cursor CLI agent (`cursor-agent`, default model
  `claude-opus-4-8-thinking-max-fast`, configurable via `BRAIN_MODEL`), turning
  natural-language commands into structured JSON actions; deterministic fallback when
  the agent is unavailable.
- Two switchable bodies: a precise procedural mannequin (exact finger-level control)
  and a photoreal Ready Player Me human (via retargeting).
- Motion engine: quaternion-slerp interpolation, procedural walk cycle, look-at, idle.
- Physics: mesh-derived collision (no walking through walls/furniture), A* pathfinding
  through doorways, a posture state-machine (stands up before walking), and a general
  posture + grounding + surfaces system (stand, stand-on-surface, sit, sit-on-floor,
  kneel, crouch, lie on back/front/side) that keeps the body grounded on its support.
- ~951 reusable motion skills (agentskills.io standard) — atomic primitives plus
  composites that reference subskills — with a progressive-disclosure loader that keeps
  each brain prompt bounded (~26k chars) regardless of library size.
- State memory: current pose, posture, position, and recent command history, persisted
  to `localStorage`, enabling relative / incremental / undo / repeat commands.

[Unreleased]: https://github.com/sumitaich1998/slavex/compare/v0.2.0...HEAD
[0.2.0]: https://github.com/sumitaich1998/slavex/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/sumitaich1998/slavex/releases/tag/v0.1.0
