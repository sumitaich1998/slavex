# slavex

A 3D humanoid in a browser apartment whose **brain is an LLM**. You speak (or type)
a natural-language command; a backend asks the `cursor-agent` CLI to translate it
into a structured JSON **Action** (target joint rotations / movement); the frontend
smoothly applies it so the character performs (almost) anything.

This repo is **Phase 0: the foundation** — the project scaffold, the locked shared
contracts, and a minimal-but-fully-wired end-to-end pipeline. Graphics, voice UX,
the furnished apartment, and the motion engine are intentionally minimal; later
phases upgrade them **without changing the contracts** below.

## Prerequisites

- **Node** ≥ 20 (built on v25). Uses ES modules (`"type":"module"`).
- **Chrome** — voice input uses the Web Speech API (Chrome recommended). A text
  box is always available as a fallback.
- **`cursor-agent`** installed and logged in. The brain runs:
  `cursor-agent -p '<PROMPT>' --output-format json --mode ask --trust --model composer-2.5-fast`
  (`--mode ask` = read-only so the brain can't edit files; `--trust` is required.)

## Run

```bash
npm install
npm run dev      # vite (http://localhost:5173) + api (http://localhost:8787)
```

Open **http://localhost:5173**, then tap the mic or type a command:
`raise your right arm`, `wave`, `sit down`, `walk to the kitchen`, `T-pose`.

Production-style (build + serve everything from the API origin):

```bash
npm run build
npm start         # serves dist + api on http://localhost:8787
```

## How the brain works

1. The frontend POSTs `{ text, state }` to `/api/command`.
2. `server/brainPrompt.js` builds a prompt (rotation convention + joint names +
   Action schema + calibration examples + current state).
3. `server/brain.js` runs `cursor-agent` (30s timeout), extracts the JSON Action
   from the envelope's `.result`, and `normalizeAction()`s it.
4. On any error/timeout it returns a deterministic keyword **fallback** so the
   pipeline never breaks.
5. The frontend `PoseEngine` interpolates the character toward the Action.

## Shared contracts (the locked surface other code builds against)

### Rotation convention (`src/character/rig.js` → `CONVENTION`)
A pose is `{ jointName: [x,y,z] }` of **absolute LOCAL Euler angles in degrees**,
applied `obj.rotation.set(degToRad(x),degToRad(y),degToRad(z))` in order `XYZ`.
Each joint's local **+Y points along the bone toward its child**; the character
stands at the origin facing **world +Z** (+X = its right, +Y = up). Omitted joints
keep their current value. See `CONVENTION` + `CALIBRATION_POSES` for worked values.

### `src/character/rig.js`
- `CONVENTION: string`
- `JOINTS: Array<{name,parent,offset,geo,rest}>` (parent-before-child)
- `JOINT_NAMES: string[]` — 51 joints (Hips, Spine, Chest, Neck, Head; Left/Right
  Shoulder/UpperArm/Forearm/Hand; 5 fingers × 3 segments per hand; Left/Right
  UpLeg/Leg/Foot/Toe).
- `REST_POSE: { [name]: [x,y,z] }`
- `CALIBRATION_POSES: { tpose, arms_up, wave_right, point_down_left_index, sit }`

### `src/protocol.js`
- `DEFAULT_DURATION_MS = 800`
- `normalizeAction(raw) -> Action` (permissive, never throws). **Action**:
  `{ say?, durationMs, pose?, sequence?{loop?,frames[]}, moveTo?{target?,x?,z?,faceDeg?}, root?{x?,y?,z?,faceDeg?}, lookAt? }`

### Classes
- `SceneManager(canvas)` → `scene, camera, renderer, controls, add(obj), start(updateFn)`
- `Apartment()` → `object3D, locations` (named `{x,z,faceDeg}` nav targets)
- `Character()` → `object3D, joints, getJoint(name), update(dt)`
- `PoseEngine(character, locations)` → `apply(action), update(dt), getStateSummary()`
- `Voice({onResult,onInterim,onStateChange})` → `start, stop, toggle, listening, supported`
- `Hud({onMicToggle})` → `setTranscript, setStatus, setThinking, addLog`

### Server
- `server/brain.js` → `think(text, state) -> Promise<Action>`
- `server/brainPrompt.js` → `buildPrompt(text, state) -> string`

## File tree

```
src/
  main.js            entry: wires everything (+ text-input fallback)
  config.js          API_BASE and shared constants
  protocol.js        Action schema + normalizeAction()  [CONTRACT]
  character/
    rig.js           joints, rest pose, calibration, convention  [CONTRACT]
    Character.js     builds the Object3D joint hierarchy + meshes
    PoseEngine.js    applies/interpolates actions, locomotion, sequences
  scene/
    SceneManager.js  renderer, camera, controls, lights, loop
    Apartment.js     placeholder room + named locations
  voice/Voice.js     Web Speech API wrapper
  ui/Hud.js          DOM overlay (mic, transcript, status, log)
server/
  index.js           express: /api/health, /api/command, static dist in prod
  brain.js           think(): cursor-agent + fallback
  brainPrompt.js     builds the brain prompt
```
