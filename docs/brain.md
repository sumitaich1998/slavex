# The brain — the open-source `slave-agent` as a motor cortex

The character's "brain" is **`slave-agent`** — our own open-source,
**provider-agnostic, bring-your-own-key** LLM client (`src/agent/`). Given a
natural-language command and the body's live state, it returns a single strict-JSON
**Action** that the frontend `PoseEngine` applies. There are **no hardcoded
commands** — the brain infers plausible, anatomically correct joint angles for
anything you ask.

The same brain core runs **unchanged in two places**:

- **In the browser** (including the Quest 3 WebXR session) — it calls your LLM
  **directly** with your own API key.
- **In Node** (the Express server) — the identical core runs server-side as a thin
  **proxy** so PC users can keep their key off the page / dodge browser CORS.

> The proprietary `cursor-agent` CLI that powered the brain in `0.1.x` is **gone**.
> The prompt, the skill loader, the Action schema, the rig convention, and the
> deterministic fallback are all **reused unchanged**, so prompt quality and the
> Action/rig contracts are identical — only the transport (a portable LLM client)
> changed.

This document is the complete reference for that integration:

- [The portable `think()` core](#think)
- [Providers & the OpenAI-compatible client](#providers)
- [BYO-key settings](#settings)
- [The server proxy](#proxy)
- [Prompt construction](#prompt)
- [JSON extraction](#json)
- [The full Action JSON schema](#action-schema)
- [The deterministic fallback](#fallback)
- [Latency & timeouts](#latency)
- [Security: where your key lives](#security)

**See also:** [`../ARCHITECTURE.md`](../ARCHITECTURE.md) (system overview),
[`rig.md`](rig.md) (joints + convention), [`skills.md`](skills.md) (the skills
section of the prompt), [`commands.md`](commands.md) (example commands),
[`vr-mr.md`](vr-mr.md) (the Quest 3 guide).

Source: [`src/agent/agent.js`](../src/agent/agent.js),
[`src/agent/providers.js`](../src/agent/providers.js),
[`src/agent/settings.js`](../src/agent/settings.js),
[`src/agent/prompt.js`](../src/agent/prompt.js),
[`src/agent/skills.js`](../src/agent/skills.js),
[`src/agent/fallback.js`](../src/agent/fallback.js), and the server wrappers
[`server/brain.js`](../server/brain.js) / [`server/index.js`](../server/index.js).

---

<a id="think"></a>
## 1. The portable `think()` core

Everything funnels through one function (`src/agent/agent.js`):

```js
think(text, state, settings, opts) -> Promise<Action>   // NEVER throws
```

- `text` — the user's command.
- `state` — the compact body snapshot from `poseEngine.getStateSummary()` plus the
  rolling command `history`.
- `settings` — the BYO-key config `{ provider, model, apiKey, baseURL, useProxy }`
  (see [§3](#settings)).
- `opts` — `{ skills?, apiBase?, timeoutMs?, signal?, fetchImpl? }` (mostly for
  tests / the integration layer).

It picks one of two paths and **always** returns a valid, normalized Action:

1. **`settings.useProxy === true`** → `thinkViaProxy()` POSTs `{ text, state,
   settings }` to the Express `/api/command` proxy (the server runs the same core).
   The forwarded settings have `useProxy` forced to `false` so the server can never
   recurse back into its own proxy.
2. **Otherwise** → `thinkDirect()` calls the LLM **directly** from wherever we are
   (browser or Node):
   - If the settings aren't [configured](#settings), skip the network and return the
     [deterministic fallback](#fallback) immediately.
   - Build OpenAI-style chat `messages` with `buildMessages(text, state, skills)`
     (progressive-disclosure skills from the in-memory catalog).
   - `callLLM(settings, messages)` → the assistant's text.
   - `extractAction()` pulls the JSON Action out of that text ([§6](#json)), then
     `normalizeAction()` ([`src/protocol.js`](../src/protocol.js)) guarantees a safe
     Action.

Every failure mode — no key, network/CORS error, HTTP error, unparseable output, a
proxy with no action — is caught and routed to `normalizeAction(fallback(text,
state))`. A last-resort `try/catch` wraps the whole pipeline, so **`think()` never
throws.**

---

<a id="providers"></a>
## 2. Providers & the OpenAI-compatible client

`src/agent/providers.js` is one small `fetch`-based client that talks to many
BYO-key backends. It only uses `fetch` + `AbortController`, both global in modern
browsers and Node 20+, so it is genuinely portable.

### Built-in presets (`PROVIDERS`)

| id | label | base URL | wire | key | default model |
|---|---|---|---|---|---|
| `openai` | OpenAI | `https://api.openai.com/v1` | openai | required | `gpt-4o-mini` |
| `anthropic` | Anthropic (Claude) | `https://api.anthropic.com` | anthropic | required | `claude-3-5-haiku-latest` |
| `openrouter` | OpenRouter | `https://openrouter.ai/api/v1` | openai | required | `openai/gpt-4o-mini` |
| `groq` | Groq | `https://api.groq.com/openai/v1` | openai | required | `llama-3.3-70b-versatile` |
| `ollama` | Ollama (local) | `http://localhost:11434/v1` | openai | none | `llama3.1` |
| `custom` | Custom (OpenAI-compatible) | *(you set it)* | openai | none | *(you set it)* |

Each preset also carries a suggested model list and a `keyHelp` hint (where to get a
key). Users can override the `baseURL` and `model` per call; `custom` expects a
`baseURL`. `DEFAULT_PROVIDER` is `openai`.

### `callLLM(settings, messages, opts) -> string`

Resolves the preset, picks the `baseURL`/`model` (settings override the preset),
sets a timeout via an internal `AbortController` (chained to any caller `signal`),
and dispatches by wire protocol. It returns the assistant's **text** (never the raw
envelope) and throws on network/HTTP/parse failure (with the key scrubbed from any
message).

`opts`: `timeoutMs` (default **60 000**), `maxTokens` (default **1024**),
`temperature` (default **0.2**), `signal`.

**OpenAI-compatible** (`openai`, `openrouter`, `groq`, `ollama`, `custom`):

```http
POST {baseURL}/chat/completions
Authorization: Bearer {apiKey}          # only sent if a key is set
Content-Type: application/json

{ "model": "...", "messages": [...], "temperature": 0.2, "max_tokens": 1024, "stream": false }
```

The reply text is read from `data.choices[0].message.content`.

**Anthropic** (`anthropic`) uses its native Messages API; the system turns are split
out of the chat messages and sent as `system`:

```http
POST {baseURL}/v1/messages
x-api-key: {apiKey}
anthropic-version: 2023-06-01
anthropic-dangerous-direct-browser-access: true   # allows the direct browser call
Content-Type: application/json

{ "model": "...", "max_tokens": 1024, "temperature": 0.2, "system": "...", "messages": [...] }
```

The reply text is the concatenation of the `text` blocks in `data.content`.

> **Browser CORS reality check.** Some providers (notably **OpenAI**) do **not**
> send permissive CORS headers, so a *direct* browser call is blocked. Anthropic
> works direct (via the header above); **Ollama / OpenRouter / Groq / many
> self-hosted endpoints** generally work direct too. When a provider blocks the
> browser, either run the headset/PC against a CORS-friendly provider or enable
> **"Route through the local server"** (the proxy, [§4](#proxy)) on a PC.

---

<a id="settings"></a>
## 3. BYO-key settings (`src/agent/settings.js`)

The user's configuration is a tiny object, persisted in `localStorage` under
`slavex.settings`:

```js
{ provider, model, apiKey, baseURL, useProxy }
```

| field | meaning |
|---|---|
| `provider` | a preset id (`openai`, `anthropic`, …) or `custom`. |
| `model` | the model id (a preset suggestion or your own). |
| `apiKey` | **your** key. Stored only in this browser; sent only to the chosen provider (or the local proxy). |
| `baseURL` | optional override (`''` = use the preset's). Required for `custom`. |
| `useProxy` | route through the Express proxy instead of calling the LLM directly. **PC only** — leave **off** for a Quest/headset session. |

Helpers: `loadSettings()`, `saveSettings(partial)`, `clearSettings()`,
`normalizeSettings(raw)`, and `redactSettings()` (a log-safe view with the key
masked). In Node (no `localStorage`) they degrade to in-memory defaults. **This
module never logs the key.**

### `isConfigured(settings)`

Decides whether `think()` attempts a live call (vs. the fallback) and whether the
first-run [Settings screen](../src/ui/SettingsScreen.js) appears:

- `useProxy` → `true` (the server decides; it may hold a server-side key).
- a key-required provider → needs a non-empty `apiKey` **and** a `model`.
- a keyless provider (Ollama / a local custom endpoint) → needs a `model` (and a
  `baseURL` for `custom`).

The Settings screen (BYO-key UI, provider/model presets, key show/hide, live
**Test connection**, Advanced base URL/proxy, **Play offline**, and a reopen gear)
is documented in [`README.md`](../README.md#-bring-your-own-key-providers).

---

<a id="proxy"></a>
## 4. The server proxy (`server/index.js`, `server/brain.js`)

The Express server exposes the **same** brain as a thin HTTP proxy:

```
GET  /api/health   -> { ok: true }
POST /api/command  -> { text, state, settings } => { action }
```

`server/brain.js#think()` runs the shared `src/agent` core server-side. It loads the
951-skill catalog from disk once (lazily, via
[`server/skillsFs.js`](../server/skillsFs.js)) and resolves the settings with
`resolveServerSettings()`:

- **Any non-empty field the client forwards wins**; gaps are filled from the
  server's own environment: `LLM_PROVIDER`, `LLM_BASE_URL`, `LLM_MODEL`,
  `LLM_API_KEY`.
- `useProxy` is always forced to `false` so the server calls the LLM **directly**
  (and can never recurse into its own proxy).

This lets a PC user **either** forward their browser key through the proxy **or**
leave the browser key blank and keep the key entirely server-side via the `LLM_*`
env vars. There is **no `cursor-agent` spawn** anywhere.

```bash
# Example: hold the key server-side; the browser never sees it.
LLM_PROVIDER=openai LLM_MODEL=gpt-4o-mini LLM_API_KEY=sk-… npm start
# Then in the app: Settings → Advanced → "Route through the local server".
```

> Dev wiring: the Vite dev server (`:5173`) proxies `/api` → `:8787`
> (`vite.config.js`); in production Express serves the built `dist` and the API on
> the same origin, so `API_BASE` is `''` (same-origin `fetch`).

---

<a id="prompt"></a>
## 5. Prompt construction (`src/agent/prompt.js`)

`prompt.js` is a **portable** port of the old server-only `brainPrompt.js`: same
sections, same Action schema, same "output ONE minified JSON" rule, same
posture/surfaces guidance and progressive-disclosure skill injection — but it takes
the skill catalog as **input** (it never reads the filesystem), so it runs in the
browser too.

- `buildMessages(text, state, skills)` → OpenAI-style chat messages:
  `[ { role: 'system', content: <instructions+state> }, { role: 'user', content:
  'USER COMMAND: "…"' } ]`. This is what `callLLM()` consumes.
- `buildSystemPrompt(text, state, skills)` → the full instruction block.
- `buildPrompt(text, state, skills)` → the legacy single-string form (kept for
  parity/testing).
- `buildSkillsSection(text, skills)` → exported so prompt size can be measured.

The system prompt's sections, in order:

1. **Role.** "You are the MOTOR CORTEX (the 'brain') of a 3D humanoid character…
   Translate the user's command into a SINGLE strict JSON 'Action'… there are NO
   hardcoded commands."
2. **Rotation convention.** The `CONVENTION` string from
   [`rig.js`](../src/character/rig.js) — absolute local euler degrees `XYZ`, +Y down
   the bone, world axes, the `±180` clamp.
3. **Joint names.** The exact `JOINT_NAMES` (all 51), with the instruction to omit
   any joint you don't want to change.
4. **Action JSON schema.** The field-by-field schema ([§7](#action-schema)),
   stressing **one minified JSON object**, no markdown/fences/prose.
5. **Rules.** Walking always **translates** via `moveTo` (never a leg-flapping
   `sequence`); posture & surfaces are **grounded** by the engine (never hand-set
   `root.y` for a posture); relative/undo/repeat/"other side" commands must **read
   the memory** in the state; keep motions physically plausible.
6. **Worked examples.** Command → Action pairs derived from the locked
   `CALIBRATION_POSES` (T-pose, arms up, wave, sit, lie on the floor, sit on the
   floor, stand on the table, walk to the kitchen, walk forward, point a finger, and
   two **relative** edits).
7. **Skills section.** `buildSkillsSection(text, skills)` — the bounded catalog of
   **every** skill plus the full bodies of the few most relevant to *this* command
   and their atomic building blocks. See [`skills.md`](skills.md).
8. **Available locations.** `state.locations` joined into a list.
9. **Current body state.** The compact live `state` (pose, posture, position,
   facing, room, affordances, history) serialized as JSON — the brain's working
   memory.

Bounds are unchanged: `MAX_PRIMARY_SKILLS = 5`, `MAX_BODY_SKILLS = 8`,
`BODY_BUDGET = 9000`, `CATALOG_BUDGET = 6000`, so the prompt stays well under
~22k chars regardless of library size.

### The skill catalog in the browser vs. Node

`prompt.js`/`agent.js` read skills from the in-memory registry in
[`src/agent/skills.js`](../src/agent/skills.js) (`getSkillCatalog()` /
`setSkillCatalog()`). The same skill objects come from two sources, via the **same
parser**, so both agree exactly:

- **Browser** — `main.js` fetches the prebuilt **`/skills.json`** (951 skills,
  generated by [`scripts/build-skills.js`](../scripts/build-skills.js) at
  `predev`/`build`) once at boot and installs it with `setSkillCatalog()`.
- **Node** — `server/skillsFs.js` reads `.cursor/skills/<name>/SKILL.md` from disk
  and parses each with the shared `parseSkill()`.

---

<a id="json"></a>
## 6. JSON extraction

The brain is told to emit **only** a minified JSON object, but `extractAction()`
(`src/agent/agent.js`) is defensive about prose or fences:

1. Strip a fenced ```` ```json … ``` ```` (or plain ```` ``` … ``` ````) block if
   present.
2. `parseJsonLoose()` tries `JSON.parse`, and on failure falls back to
   `sliceBalancedJson()` — the **first balanced `{…}` substring**, tracking
   string/escape state so braces inside strings are ignored.
3. The result is run through `normalizeAction()` and returned. If nothing parses,
   `think()` falls back.

The proxy path is simpler: the server already returns a normalized `{ action }`, so
the client just `normalizeAction()`s it again (cheap and idempotent) for safety.

---

<a id="action-schema"></a>
## 7. The Action JSON schema

The brain emits an **Action**; `normalizeAction()` (`src/protocol.js`) is the single
validation boundary. It is **permissive about input** (accepts `{x,y,z}` objects as
well as `[x,y,z]` triples, coerces numeric strings, drops junk) but **guarantees a
safe Action out** and **never throws**. All fields are optional except `durationMs`
(always present in the output). **This contract is unchanged from `0.1.x`.**

```jsonc
{
  "say":       "string",                      // a short line the character says
  "durationMs": 800,                          // transition time in ms (REQUIRED out)
  "posture":   "stand|standOn|sit|sitFloor|kneel|crouch|lieBack|lieFront|lieSide",
  "pose":      { "<JointName>": [x, y, z] },  // ABSOLUTE local euler degrees
  "sequence":  {                              // keyframed animation
    "loop": true,                             // true = forever, or N = repeat N times
    "frames": [ { "t": 0.0, "pose": { }, "root": { "x":0,"y":0,"z":0,"faceDeg":0 } } ]
  },
  "moveTo":    { "target": "<name>", "x": 0, "z": 0, "faceDeg": 0 },
  "root":      { "x": 0, "y": 0, "z": 0, "faceDeg": 0 },
  "lookAt":    [x, y, z]
}
```

### Field reference

#### `say` — `string`
A short spoken line, shown in the HUD log and remembered as `lastSay`. Trimmed and
**truncated to 400 chars**. Empty/whitespace is dropped.

#### `durationMs` — `number` (required in output)
The transition time for this Action. Clamped to **`[100, 12000]`**; defaults to
**`800`** (`DEFAULT_DURATION_MS`) when missing/invalid. For a `sequence`, this is the
total time across all frames; per-segment time is derived from frame `t` deltas.

#### `posture` — `string`
A **physical posture** the engine **grounds** onto its support so the body never
floats or clips. Validated against the closed set (anything else is silently
dropped):

| posture | meaning |
|---|---|
| `stand` | Upright, feet on the floor. Also the "get up / off a surface" reset. |
| `standOn` | Upright, feet on an **elevated surface** named by `moveTo.target`. |
| `sit` | Seated — pelvis on a **seat** surface (`moveTo.target` = a sit anchor). |
| `sitFloor` | Seated low on the floor (cross-legged). No `moveTo`. |
| `kneel` | Kneeling, shins/knees on the support. |
| `crouch` | Squatting low, feet on the support. |
| `lieBack` | Supine (on the back), horizontal. |
| `lieFront` | Prone (face down), horizontal. |
| `lieSide` | On the side, horizontal. |

> **Do not** also set `root.y` with a posture — the engine **owns** the grounded
> height + tilt. The measured grounding constants are documented in
> [`rig.md`](rig.md#postures).

Examples:

```jsonc
// lie on the floor (engine grounds the body flat; no root.y, no moveTo)
{ "durationMs": 1400, "posture": "lieBack", "say": "Lying down." }

// sit on the floor cross-legged
{ "durationMs": 1100, "posture": "sitFloor", "say": "Getting comfy." }

// stand ON the dining table (engine lifts the feet onto its measured top)
{ "durationMs": 2200, "posture": "standOn", "moveTo": { "target": "tableTop" }, "say": "Up I go!" }

// sit on the couch (a sit anchor from state.surfaces)
{ "durationMs": 1200, "posture": "sit", "moveTo": { "target": "couchSeat" }, "say": "Comfy." }
```

#### `pose` — `{ [JointName]: [x, y, z] }`
The core field: a map of joint name → **absolute local euler degrees**, applied
`XYZ`. Sanitization (`cleanPose`): unknown joint names are **dropped**, each triple
is coerced and each angle **clamped to `[-180, 180]`**; an empty result becomes
`undefined`. The value **replaces** the joint's current rotation; **omit** a joint
to leave it as-is (the engine's partial-pose merge retargets only the named joints).

```jsonc
// raise both arms straight up
{ "durationMs": 700, "pose": { "LeftUpperArm": [0,0,-90], "RightUpperArm": [0,0,90] }, "say": "Reaching up!" }
```

See [`rig.md`](rig.md) for every joint name and worked angle tables.

#### `sequence` — `{ loop, frames[] }`
A keyframed animation (waving, clapping, dancing, marching in place). `loop` is
`true` (forever) or a number `N` (repeat `N` times, clamped `0..1000`); anything else
→ `false`. `frames` is a list of `{ t, pose?, root? }`:

- `t` — normalized time `0..1` within `durationMs` (frames are sorted by `t`).
- `pose` — a partial pose for that keyframe (same rules as `pose`).
- `root` — an optional root transform delta for that keyframe (e.g. a hop, a spin).

A frame with neither `pose` nor `root` still advances time (holds the pose). An
empty/invalid `frames` makes the whole `sequence` `undefined`.

```jsonc
// wave the right hand, twice
{
  "durationMs": 1600, "say": "Hi there!",
  "sequence": { "loop": 2, "frames": [
    { "t": 0.0, "pose": { "RightUpperArm": [0,0,-10], "RightForearm": [0,0,90], "RightHand": [0,0,0] } },
    { "t": 0.5, "pose": { "RightForearm": [0,0,60], "RightHand": [0,0,25] } },
    { "t": 1.0, "pose": { "RightForearm": [0,0,90], "RightHand": [0,0,-25] } }
  ] }
}
```

> **Walking is never a `sequence`.** A leg-lifting sequence flaps the legs *in
> place*. To travel, use `moveTo` (the engine generates the gait). A `sequence` is
> only correct for in-place animation, including the explicit "march in place" case.

#### `moveTo` — `{ target?, x?, z?, faceDeg? }`
Walk the body. `cleanMoveTo` keeps it only if it has a `target` or an `x`/`z`:

- `target` — a named place or surface (trimmed string). Fuzzy-resolved by the
  engine against `state.locations`/`state.surfaces` (camelCase split, articles
  dropped, substring/word-overlap), so `"the kitchen"` / `"kitchen counter"` →
  `kitchen`.
- `x`, `z` — explicit world coordinates (how a bare "walk forward" arrives: a few
  meters ahead in the current facing).
- `faceDeg` — the heading to settle on after arriving (`0` = +Z, `90` = +X).

The engine plans a collision-free path (around furniture, through doorways), auto-
stands a seated/lying body first, and stops adjacent to furniture before settling.

```jsonc
{ "durationMs": 2500, "moveTo": { "target": "kitchen" }, "say": "On my way." }
{ "durationMs": 2400, "moveTo": { "x": 0, "z": 2.5 }, "say": "Walking forward." }   // bare "walk forward"
{ "durationMs": 2200, "moveTo": { "target": "center", "faceDeg": 180 }, "say": "Coming over." }
```

#### `root` — `{ x?, y?, z?, faceDeg? }`
Move/turn the **whole body** directly (no posture grounding). `cleanTransform` keeps
the numeric fields. `y < 0` lowers the body (ad-hoc dips **without** a posture);
`faceDeg` turns it. Prefer `posture`/`moveTo` for sitting/lying/walking — `root` is
for one-off transforms (a small dip, a turn in place).

```jsonc
{ "durationMs": 900, "root": { "faceDeg": 180 }, "say": "Turning around." }
```

#### `lookAt` — `[x, y, z]`
A **world point** to aim the head + neck at, applied as a clamped additive bias
(yaw ≤ 70°, pitch ≤ 45°, split across neck + head). Kept only if it is a length-3
numeric array. It persists until changed; it cooperates with a pose-driven head
rotation rather than overriding it.

---

<a id="fallback"></a>
## 8. The deterministic fallback (`src/agent/fallback.js`)

If there is **no key**, the **LLM call fails** (network/CORS/HTTP), the output is
**unparseable**, or the proxy returns nothing, `think()` returns
`normalizeAction(fallback(text, state))` instead — so the pipeline **never breaks**.
The `fallback` is a small, keyword-based matcher (it is **not** the real brain;
replies are prefixed `(brain offline)`). It is **pure** (rig data only), so it runs
identically in the browser and Node:

| If the text contains… | Fallback Action |
|---|---|
| `sit`, `seat` | sit pose + `root.y:-0.45` |
| `stand`, `get up`, `rest`, `relax`, `reset` | `REST_POSE`, `root.y:0` |
| `t-pose` / `tpose` / `t pose` | `CALIBRATION_POSES.tpose` |
| `arms up`, `raise your arms`, `hands up`, `reach up` | `CALIBRATION_POSES.arms_up` |
| `wave`, `hello`, `hi`, `greet` | a 2-loop wave `sequence` |
| `point` + `down` | `point_down_left_index` |
| `walk` / `go to` / `move to` / `head to` (+ a known location) | `moveTo:{target}` (else `center`) |
| `right`/`left arm/hand` + `raise`/`lift`/`up` | raise that upper arm |
| (anything else) | a tiny shrug |

For walks, the fallback fuzzy-matches the spoken destination against
`state.locations` (camelCase-aware). The same `normalizeAction` is applied to its
output, so a fallback Action is exactly as safe as a real one. **"Play offline" in
the Settings screen deliberately uses this path** — the man still waves, sits,
walks, and strikes basic poses with no AI and no key, fully on-device.

---

<a id="latency"></a>
## 9. Latency & timeouts

There is no heavy default reasoning model anymore — **latency is whatever the
provider/model you pick takes.** A small, fast model (e.g. `gpt-4o-mini`,
`llama-3.1-8b-instant`, a local Ollama model) typically answers in **~1–4 s**; a
big reasoning model can take much longer. The timing budget is layered so you are
never left hanging:

| Guard | Where | Default | Effect |
|---|---|---|---|
| `timeoutMs` (per LLM call) | `providers.js#callLLM` | `60000` ms | aborts the provider request; routes to the fallback. |
| `COMMAND_TIMEOUT_MS` | client (`src/config.js`) | `120000` ms | `AbortController` aborts the whole command. |

The HUD shows a live "thinking…" status while a command is in flight, and only one
command runs at a time (the `inFlight` guard in `main.js`). To make commands
snappier, pick a faster model in the Settings screen.

The server logs a one-line summary + measured latency per command, e.g.:

```
[command] "wave your right hand" -> sequence:3f (1840ms)
```

---

<a id="security"></a>
## 10. Security — where your key lives

- The API key is entered into a **password field**, stored only in **this browser's
  `localStorage`** (`slavex.settings`), and sent **only** to the provider you choose
  (in the auth header) — or, if you enable the proxy, to your **own local server**.
- The key is **never** put in a URL, **never** logged, and error messages are
  **scrubbed** of anything key-shaped (`sk-…` → `sk-***`) by both the agent and the
  provider client before they reach the console or the UI.
- On a **PC**, you can keep the key entirely **server-side** with the `LLM_*` env
  vars and enable "Route through the local server" so the browser never holds it.
- On a **Quest 3 / headset**, there is no local server, so use a provider the
  browser can call directly (or a CORS-friendly endpoint) — see the CORS note in
  [§2](#providers) and the [VR/MR guide](vr-mr.md).
