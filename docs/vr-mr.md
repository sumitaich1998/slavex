# 🥽 VR & Mixed Reality on the Quest 3 (WebXR)

slavex runs in **WebXR**, so the same browser app you use on a PC can drop you
*inside* the apartment in **immersive VR** — or place the man in **your real room**
in passthrough **mixed reality** — on a **Meta Quest 3** (and any other WebXR
headset). It runs in the **Quest browser** (or installed as a **PWA**); there is **no
native store app**.

This is the complete on-device guide:

- [Requirements](#requirements)
- [Serving slavex to the headset (the HTTPS requirement)](#serving)
- [The brain on a headset (keys & CORS)](#brain)
- [Enter VR vs MR](#enter)
- [Placing the man in MR](#placing)
- [In-headset commands (panel · keyboard · voice)](#commands)
- [Comfort & locomotion](#comfort)
- [Install as a PWA](#pwa)
- [Troubleshooting](#troubleshooting)
- [On-device test checklist](#checklist)

**See also:** [`README.md`](../README.md) (install/run), [`../ARCHITECTURE.md`](../ARCHITECTURE.md#12-webxr--vr--mr-srcxr)
(the XR architecture), [`brain.md`](brain.md) (the BYO-key brain),
[`commands.md`](commands.md) (what to say). Source: [`src/xr/XRManager.js`](../src/xr/XRManager.js),
[`src/xr/XRMenu.js`](../src/xr/XRMenu.js), [`src/xr/Panel3D.js`](../src/xr/Panel3D.js),
[`src/input/InputManager.js`](../src/input/InputManager.js),
[`src/scene/SceneManager.js`](../src/scene/SceneManager.js).

---

<a id="requirements"></a>
## 1. Requirements

- A **Meta Quest 3** (or Quest Pro / 3S; any WebXR runtime with `immersive-vr` and,
  for MR, `immersive-ar` passthrough). The Quest browser ships WebXR.
- The page must load over a **secure context**: **`https://`** or
  **`http://localhost`**. WebXR (`navigator.xr`) is unavailable on plain `http://`,
  so a headset loading slavex over your LAN **needs HTTPS** (see [§2](#serving)).
- An **LLM API key** for the full AI brain (or **Play offline** for built-in
  motions). On a headset, pick a provider the browser can call directly — see
  [§3](#brain).

The 2D app feature-detects support at boot and only shows **"Enter VR"** /
**"Enter MR"** when the headset reports each mode (`XRManager.init()` →
`navigator.xr.isSessionSupported('immersive-vr' | 'immersive-ar')`). On a PC with no
headset, both buttons stay hidden — which is exactly what the headless smoke test
asserts.

---

<a id="serving"></a>
## 2. Serving slavex to the headset (the HTTPS requirement)

Your PC's `localhost` is **not** reachable from the headset, and WebXR refuses plain
`http://` over the LAN, so you must serve slavex over **HTTPS** to the Quest. Pick
whichever is easiest:

### Option A — a tunnel (easiest)
Run the dev server, then expose it with an HTTPS tunnel and open the tunnel URL in
the Quest browser:

```bash
npm run dev            # Vite SPA :5173 (proxies /api -> :8787), API :8787
# in another terminal, tunnel the Vite port (any of these):
cloudflared tunnel --url http://localhost:5173
# or:  npx localtunnel --port 5173
# or:  ngrok http 5173
```

Tunnelling **the Vite port (5173)** is enough: in dev, Vite proxies `/api` →
`:8787`, so the brain proxy (if you use it) rides the same origin. Open the printed
`https://…` URL on the Quest.

### Option B — HTTPS on your LAN
Serve directly over your network with TLS (no third-party tunnel):

```bash
# Dev, exposed on the LAN with a cert (self-signed certs may warn in the Quest browser):
npm run dev -- --host --https
# then open https://<your-PC-LAN-IP>:5173 on the Quest
```

For a self-signed cert you'll get a browser warning to accept once. A trusted cert
(e.g. via [`mkcert`](https://github.com/FiloSottile/mkcert) or a reverse proxy like
Caddy/Traefik) avoids the warning.

### Option C — a production build behind HTTPS
```bash
npm run build && npm start     # Express serves dist + API on :8787 (http)
# put it behind an HTTPS reverse proxy or a tunnel, then open that URL on the Quest
```

> **Why HTTPS?** It's a WebXR security requirement, not a slavex choice. The renderer
> is created with `alpha: true` specifically so the Quest compositor can show your
> real room behind the man in MR — but none of it is reachable without a secure
> context.

---

<a id="brain"></a>
## 3. The brain on a headset (keys & CORS)

On a headset the brain runs **in the Quest browser** and calls your LLM **directly**
with your key. Two practical notes:

- **Leave "Route through the local server" OFF** on a headset (it's the PC-only
  proxy; there's no local Express server reachable from the Quest in a typical
  setup). The Settings screen labels it *"PC only — leave off for Quest / headset."*
- **Pick a provider the browser can call.** Some providers (notably **OpenAI**)
  block direct browser calls with CORS. Providers that generally work direct from a
  browser include **Anthropic** (slavex sends the required direct-browser header),
  **OpenRouter**, **Groq**, and **Ollama / a custom endpoint** on your LAN. If your
  preferred provider is CORS-blocked, use a CORS-friendly one for the headset, or
  **Play offline**.

Open the gear (⚙, bottom-left) to set the provider/model/key before entering XR. See
[`brain.md`](brain.md#providers) for the full provider matrix and CORS details.

---

<a id="enter"></a>
## 4. Enter VR vs MR

Tap **Enter VR** or **Enter MR** in the 2D app (a tap is required — WebXR session
entry must come from a user gesture). Then put on the headset.

### Immersive VR (`immersive-vr`)
You're standing **inside the virtual apartment at 1:1 human scale**. You get:

- **Controller lasers** (and rendered controllers when the profile loads).
- The **wrist command panel** on your left hand ([§5](#commands)).
- Comfort **teleport + snap-turn** locomotion ([§6](#comfort)).

The apartment, lighting, and the man are all there — walk up to him, circle him,
and command him.

### Passthrough MR (`immersive-ar`)
The virtual apartment is **hidden** and the background becomes **see-through**, so
you see **your real room** with **only the man** standing in it (plus a soft contact
shadow grounding him). A **hit-test reticle** lets you place him on a real surface —
see [§5](#placing). This mode requests `local-floor` (required) plus optional
`hit-test`, `anchors`, `plane-detection`, `mesh-detection`, and `dom-overlay`.

### Switching & exiting
- The panel's **Switch** button toggles **VR ↔ MR** (it cleanly ends the current
  session and starts the other; the button press supplies the required user
  gesture).
- **Exit** (panel) or the system gesture leaves XR and restores the exact 2D desktop
  view (camera, controls, background, and the man's pre-MR pose are all snapshotted
  and restored).

---

<a id="placing"></a>
## 5. Placing the man in your real room (MR)

When you enter MR, the man first appears **~1.5 m in front of you** (a sensible
fallback) until you place him. To put him exactly where you want:

1. **Aim** a controller at your real **floor** (or a detected surface). A purple
   **reticle** ring snaps to where the ray meets the surface (driven by the WebXR
   hit-test).
2. **Pull the trigger** (`select`). The man (and his contact shadow) jump to the
   reticle and **turn to face you**.
3. slavex creates an **XR anchor** there (best-effort) so he stays locked to that
   real-world spot as tracking refines.

After placement he behaves normally — commands like *"walk to me"*, *"sit down"*, or
*"wave"* move him **relative to where you placed him** (his transform lives under a
placement group, so the PoseEngine keeps driving him in that local frame).

> If the runtime doesn't grant `hit-test`, the reticle won't appear; the man stays at
> the in-front fallback and you can still command him. Granting room/space data
> (plane/mesh) improves placement and anchoring.

---

<a id="commands"></a>
## 6. In-headset commands (panel · keyboard · voice)

Every in-headset input flows through the **same** unified `InputManager` as
voice/text on the PC, so a headset command is identical downstream
(`InputManager → onCommand → slave-agent → PoseEngine`).

### The wrist command panel
A glassy panel mounted on your **left controller grip** (it falls back to a
head-locked panel if there's no left controller). **Point a laser at a button and
pull the trigger** to press it. A **squeeze** toggles the panel's visibility.

| Control | What it does |
|---|---|
| 8 **quick commands** | `Wave` · `Point` (at me) · `Sit down` · `Stand up` · `Come here` · `Lie down` · `Kitchen` (walk to) · `Dance` |
| **Speak** | Push-to-talk voice (toggles listening; see the caveat below) |
| **Type** | Free-text entry — the in-VR keyboard (VR) or the system keyboard (MR) |
| **Switch** | Toggle VR ↔ MR |
| **Exit** | Leave XR |

### Free-text — keyboard
- **In MR**, **Type** opens a **dom-overlay text field** composited over passthrough;
  tapping it summons the **Quest system keyboard**. Press Enter / **Send** to submit.
- **In VR**, the page DOM isn't reachable, so **Type** opens an **in-VR QWERTY
  keyboard** (a world-space panel billboarded to face you). Point-and-trigger the
  keys; **Enter** submits the typed command, **✕** closes it.

### Voice — the caveat
**Speak** uses the **Web Speech API** via the same voice path as the PC. The Quest
browser's support for speech recognition is **limited/variable** — slavex checks
`voiceSupported` and, if it's unavailable, the Speak button no-ops with a console
warning. **Use the quick commands or the keyboard if voice isn't available in your
headset browser.**

---

<a id="comfort"></a>
## 7. Comfort & locomotion (VR)

VR uses **comfort locomotion** (no smooth stick-driven movement, which is the main
nausea trigger):

| Input | Action |
|---|---|
| **Left thumbstick — push forward** | Aim a teleport: a green floor ring shows the destination (clamped to the apartment's walkable bounds). |
| **Left thumbstick — release** | Commit the teleport (your rig jumps to the ring). |
| **Right thumbstick — flick left/right** | **Snap-turn** by 30° (no continuous rotation). |

You start in an open spot in the living/dining area facing the man. Everything is at
**1:1 scale** (a `local-floor` reference space), so the apartment feels life-sized.

---

<a id="pwa"></a>
## 8. Install as a PWA

You can run slavex straight from the **Quest browser tab** — WebXR works from a
normal tab. For a cleaner launch, the Quest browser can **install / save the page as
an app** (its menu → *Install* / *Save to apps* / *Add shortcut*); launching the
installed PWA opens slavex full-screen with the **Enter VR / Enter MR** buttons ready.
There is **no native store app** — it's the open web the whole way down.

---

<a id="troubleshooting"></a>
## 9. Troubleshooting

- **No "Enter VR/MR" buttons** — the page isn't on HTTPS/localhost, or the headset
  didn't report support. Confirm the URL is `https://…` and you opened it *in the
  Quest browser* (not cast from a PC). On a PC with no headset the buttons are hidden
  by design.
- **"Enter…" does nothing / session fails** — entry must be a direct tap (user
  gesture). Tap the button itself; don't trigger it programmatically.
- **MR shows the virtual room, not my real room** — passthrough needs `immersive-ar`
  granted and the system passthrough permission; re-enter MR and allow it.
- **The reticle never appears in MR** — `hit-test` wasn't granted; the man uses the
  in-front fallback. Grant space/room data and re-enter.
- **No rendered controllers (just lasers)** — the controller-model profiles load from
  a CDN; offline or blocked, slavex falls back to **laser-only**, which is fully
  functional.
- **Speak doesn't listen** — the Quest browser likely lacks Web Speech; use the quick
  commands or **Type**.
- **The brain says `(brain offline)`** — no key, or the provider blocked the direct
  browser call (CORS). Open ⚙ and use a browser-callable provider, or **Play
  offline**. See [§3](#brain).

---

<a id="checklist"></a>
## 10. On-device test checklist

These items **can only be verified on a real headset** (the headless CI smoke test
covers the 2D app, support-gating, and the offline command path, but cannot open an
XR session). Run through this on a Quest 3 after a release:

### Session & rendering
- [ ] **Enter VR** opens an `immersive-vr` session from the button tap (user
      activation); the apartment renders at 1:1 with no post-FX artifacts (the
      EffectComposer is correctly bypassed in-session).
- [ ] **Enter MR** opens an `immersive-ar` session; **passthrough is visible** — the
      virtual apartment is hidden and **only the man + contact shadow** appear in the
      real room (`scene.background` cleared, clear-alpha 0).
- [ ] **VR ↔ MR Switch** works from the panel button (the new session starts from
      the button's user activation; the old one ends cleanly).
- [ ] **Exit** restores the exact 2D view (camera, OrbitControls, background) and the
      man's pre-MR pose.

### MR space features (permission grants)
- [ ] **hit-test** — the reticle tracks real surfaces.
- [ ] **anchors** — a placed man stays locked to the spot as tracking refines.
- [ ] **plane-detection / mesh-detection** — granted without error (used to refine
      placement); MR still works if denied (in-front fallback).
- [ ] First-frame **fallback placement** (~1.5 m ahead) appears before you place him.

### Controllers & input
- [ ] **Controller profiles** load from the CDN (rendered controllers); confirm the
      **laser-only fallback** when offline.
- [ ] **Wrist-panel offsets** — the panel attaches to the **left grip** at a readable
      tilt; the **head-locked fallback** appears if the left controller is absent;
      **squeeze** toggles visibility.
- [ ] **Thumbstick mapping** — **left = teleport** (push to aim, release to commit,
      clamped to walkable bounds), **right = snap-turn** 30° (uses xr-standard
      `axes[2]/[3]`, with a touchpad `axes[0]/[1]` fallback).
- [ ] All **8 quick commands** + **Speak/Type/Switch/Exit** fire via point-and-
      trigger.

### Text & voice
- [ ] **MR dom-overlay keyboard** — **Type** opens the overlay field and the **Quest
      system keyboard**; Enter/Send submits.
- [ ] **In-VR keyboard** — **Type** opens the world-space QWERTY; keys/Enter/✕ work
      and it stays billboarded to you.
- [ ] **Web Speech availability** — confirm whether **Speak** can listen in this
      headset browser; verify the graceful no-op + warning when it can't.

### Brain
- [ ] A live command (e.g. *"wave"*, *"walk to the kitchen"*) round-trips through the
      browser LLM with your key (no proxy) and the man performs it; **Play offline**
      still produces built-in motions with no key.
