# Motion skills & the skill-authoring guide

slavex ships **~951 motion skills** in `.cursor/skills/<name>/SKILL.md`
([agentskills.io](https://agentskills.io) format). Skills are the brain's **motion
library**: each one teaches the brain how to pose/move part of the body (or perform
a whole behaviour) in the rig's exact joint convention. A bigger, well-written
library makes the brain **more accurate** — and thanks to **progressive
disclosure**, it does so **without making the brain slower**.

Contents:

- [How the library is structured: atomic vs composite](#structure)
- [How the loader selects & injects (progressive disclosure)](#disclosure)
- [Composition: how subskills are pulled in](#composition)
- [The `SKILL.md` format](#format)
- [The categories](#categories)
- [Authoring guide: add a new skill](#authoring)
- [A worked example](#worked)
- [Selection tips](#selection)

**See also:** [`../ARCHITECTURE.md`](../ARCHITECTURE.md#9-the-skill-loader--progressive-disclosure-serverskillsjs),
[`brain.md`](brain.md) (how the skills section sits in the prompt),
[`rig.md`](rig.md) (joint names + convention), [`commands.md`](commands.md) (what the
library can do). Source: [`src/agent/skills.js`](../src/agent/skills.js),
[`src/agent/prompt.js`](../src/agent/prompt.js), the Node loader
[`server/skillsFs.js`](../server/skillsFs.js) + the prebuild
[`scripts/build-skills.js`](../scripts/build-skills.js), and the in-repo authoring
guide [`.cursor/skills/README.md`](../.cursor/skills/README.md).

---

<a id="structure"></a>
## 1. Atomic vs composite

The library is **layered**, built on **single responsibility + composition**, so it
stays small, accurate, and cheap to inject.

### Atomic skills — the building blocks (14 total)

Each owns **one** thing and nothing else, and declares **no** `subskills` (they are
leaves):

- **Chain atomics** (one joint *group*): `move-arm`, `move-leg`,
  `move-hand-and-fingers`, `move-head-and-neck`, `move-torso`.
- **Locomotion / posture atomics**: `walk`, `turn-and-face`, `sit-and-stand`,
  `balance-and-posture` (the always-on modifier).
- **Micro-atomics** (one DOF / primitive, reused by many composites):
  `bend-knees`, `bend-elbow`, `rotate-wrist`, `shift-weight`, `plant-foot`. Each is
  a focused slice of a chain atomic and **defers to it** for full detail.

### Composite skills — higher-level actions (~937 total)

A dance, sport, exercise, whole-body/multi-limb gesture, furniture interaction, or
navigation/edge-case behaviour. A composite **explains itself in terms of its atomic
parts**, **declares** them with a `subskills:` frontmatter list (and optionally a
`Composes: …` note in the body), and still ends with a final, copy-pasteable
example `Action`.

> **Design principle.** We deliberately **do not** explode into thousands of flat
> skills — that bloats the always-on catalog and dilutes selection. The goal is a
> **library of good composites over a handful of crisp atomics**, wired together
> with `subskills`. (The current library reaches ~951 by covering an enormous range
> of named human motions; every one still resolves to the same atomic primitives.)

```mermaid
flowchart TD
  subgraph Atomics["14 ATOMIC primitives (leaves, no subskills)"]
    MA["move-arm"]; ML["move-leg"]; MH["move-hand-and-fingers"]
    MHN["move-head-and-neck"]; MT["move-torso"]; W["walk"]
    TF["turn-and-face"]; SS["sit-and-stand"]; BP["balance-and-posture"]
    BK["bend-knees"]; BE["bend-elbow"]; RW["rotate-wrist"]; SW["shift-weight"]; PF["plant-foot"]
  end
  subgraph Composites["~937 COMPOSITE skills (declare subskills:)"]
    JJ["jumping-jacks"]; MW["moonwalk"]; TFH["tennis-forehand"]; NAV["navigate-to-place"]
  end
  JJ -->|subskills| ML & MA & BK
  MW -->|subskills| ML & BP
  TFH -->|subskills| MA & MT & TF
  NAV -->|subskills| W & TF
  BP -. "always reserved" .- Composites
```

---

<a id="disclosure"></a>
## 2. Progressive disclosure — how selection & injection work

The prompt must stay **bounded** no matter how big the library grows, so the skills
section ([`buildSkillsSection`](../src/agent/prompt.js)) has two layers:

### Layer 1 — the catalog (always-on, *every* skill)

`buildCatalog(all)` lists **every** skill so the model always knows the full
vocabulary and can compose freely. It is **hard-capped at `CATALOG_BUDGET` ≈ 6000
chars** and **degrades gracefully** through four tiers as the library grows:

| Tier | Format | When |
|---|---|---|
| **T1** | `- name [category]: short description` | small library (richest) |
| **T2** | `- name [category]` | medium (drop descriptions) |
| **T3** | grouped by category: `- category (N): name, name, …` | large (drop per-skill lines) |
| **T4** | grouped, names per category **capped** with `…+N more` | 900+ (budget shared across categories) |

At T4 the budget is **shared across categories** so *every* category survives (it
never truncates whole categories off the end); a final line-boundary cut is the
absolute backstop. At ~951 skills the catalog runs in the grouped tiers.

### Layer 2 — the bodies (relevant only)

`selectSkills(text)` **scores the whole library** against the command and injects the
**full body of only the top few**, plus their atomic building blocks. The scoring
(`scoreSkill`) sums token overlap (with light stemming + substring matching):

| Signal | Points |
|---|---|
| Exact full-name hit (`wordHit`) — lets a *specific* skill outrank a generic one | **+4** |
| Each name-token match | +3 |
| Category match (e.g. "dance" command vs `category: dance`) | +2 |
| Each curated/explicit trigger word (whole-word; phrases; compound like `moonwalk ⊃ walk`) | +2 |
| Description overlap (capped at 4) | +1 each |
| Name-compound for new skills without triggers | +1 |

A skill must score **≥ `MIN_SCORE` (2)** to be considered relevant (besides the
always-on modifier). Results are sorted highest-first (ties broken by name for
deterministic prompts). When **nothing** clears the threshold, **only**
`balance-and-posture` is returned — the catalog already tells the model the rest
exist, so there is deliberately **no** "inject everything" fallback.

### Layer 3 — the bounds that keep it cheap

`prompt.js` enforces:

| Constant | Value | Role |
|---|---|---|
| `MAX_PRIMARY_SKILLS` | 5 | top-ranked bodies requested from `selectSkills` |
| `MAX_BODY_SKILLS` | 8 | **hard cap on total injected bodies** (primaries + subskills + balance) |
| `BODY_BUDGET` | 9000 | **total injected-body character budget** |
| `CATALOG_BUDGET` | 6000 | catalog character cap |
| (always-on) | — | `balance-and-posture` is reserved a slot/budget so it is never trimmed |

Injection ordering is deliberate: the **top match first**, then the **atomic
building blocks of the top composite**, then the remaining primaries, then any other
resolved subskills — so even a command that selects several near-duplicate
composites still surfaces the primitives. With a fixed prompt base, these caps keep
the whole `buildPrompt` **well under ~22k chars** regardless of library size — the
expensive part (bodies) is hard-capped, and the cheap part (the catalog) is bounded
too.

<a id="bounded"></a>

```mermaid
flowchart LR
  CMD["command text"] --> SEL["selectSkills(text)"]
  ALL["loadSkills() (cached)"] --> SEL
  ALL --> CAT["buildCatalog() ≤6000c"]
  SEL --> PRI["top ≤5 primaries (score ≥2)"]
  PRI --> EXP["expandSubskills() — atomics of the composites"]
  PRI --> BUD["pack into ≤8 bodies / ≤9000c<br/>(balance-and-posture reserved)"]
  EXP --> BUD
  CAT --> OUT["SKILLS section"]
  BUD --> OUT
```

---

<a id="composition"></a>
## 3. Composition — how subskills are pulled in

When a **composite** is selected for a command, `expandSubskills(primaries)` resolves
the bodies of the atomics it references via `subskills:` and injects them as
**building blocks** — so the brain sees both the high-level recipe *and* the
primitives it is made of:

- Resolution is **one level deep** (atomics are leaves, so this terminates and stays
  small).
- Results are **de-duplicated** (a subskill already injected as a primary, or the
  reserved `balance-and-posture`, is never repeated) and kept in declaration order.
- Unknown subskill names are skipped safely (never throws).

The always-on **catalog** stays names + descriptions only, so adding composites
never bloats it — composition enriches only the *injected* set, which is
hard-bounded.

Example: the command *"do jumping jacks"* selects the `jumping-jacks` composite
(`subskills: [move-leg, move-arm, bend-knees]`). The prompt then injects the
`jumping-jacks` body **and** the `move-leg`, `move-arm`, `bend-knees` atomic bodies
(plus `balance-and-posture`), all within the caps.

---

<a id="format"></a>
## 4. The `SKILL.md` format

Each skill is a folder `.cursor/skills/<name>/` containing one `SKILL.md` with YAML
**frontmatter** + a Markdown **body**.

### Frontmatter fields

| field | required | notes |
|---|---|---|
| `name` | yes | lowercase-hyphenated id; **must match the folder name** (e.g. `move-arm`, `jumping-jacks`). |
| `description` | yes | Third-person "**what** it does + **when** to use it", packed with trigger words/synonyms. This is **both** the catalog line **and** what the selector scores — make it specific and keyword-rich. |
| `category` | yes | one of the [categories below](#categories). |
| `disable-model-invocation` | yes | always `true` — kept for agentskills.io compatibility. slavex's prompt builder injects skills **explicitly and boundedly** (progressive disclosure), so the brain never auto-loads *every* skill (which would bloat/slow the prompt). |
| `triggers` | no | extra comma-separated trigger words to sharpen selection beyond the description (e.g. `roundhouse, snap kick`). |
| `subskills` | composites only | the atomic primitives this composite is built from, e.g. `[move-arm, move-torso]`. The loader injects their bodies as building blocks (deduped, bounded). **Atomics omit this.** |

The parser (`parseFrontmatter` in `skills.js`) is a small, forgiving YAML-ish reader:
it supports `key: value`, quoted values, folded/literal block scalars (`>` / `|`),
and simple `- item` lists; `subskills` accepts either inline `[a, b]` or a YAML list.
A missing/malformed file is skipped, never fatal.

### The template

```markdown
---
name: <lowercase-hyphenated id; matches the folder name>
description: >
  Third-person "WHAT it does + WHEN to use it", packed with the trigger
  words/synonyms a user might say. This text is BOTH the catalog line and what
  the selector scores, so make it specific and keyword-rich.
category: <one of the categories below>
disable-model-invocation: true
# triggers: roundhouse, snap kick, front kick      # OPTIONAL extra trigger words
# subskills: [move-arm, move-torso]                 # COMPOSITES ONLY: atomic building blocks
---

# <name>

<1–3 sentences: which EXACT rig joints this uses and the angle convention
(ABSOLUTE local euler degrees [x,y,z], applied XYZ). Keep it concise.>

Composes: move-arm + move-torso        # COMPOSITES ONLY (optional but recommended)

## Recipes / Worked Actions
- "<example command>" -> {"durationMs":700,"pose":{"<Joint>":[x,y,z]}}
- ...one or more MINIFIED-JSON example Actions using REAL joint names...

## Limits & posture
<joint ranges; defer the cross-cutting checks to balance-and-posture>
```

### Body guidance

- Use the **exact rig joint names** (see [`rig.md`](rig.md) / `JOINT_NAMES`).
- Angles are **absolute local euler degrees `[x,y,z]`**, applied `XYZ`.
- Include at least one copy-pasteable **minified-JSON** example `Action`.
- Keep it **concise** — bodies are only injected when most relevant, and there is a
  global injected-body budget. **Front-load** the exact joint names + examples.
- For locomotion, **walking always translates** via `moveTo` (never a leg
  `sequence`). To sit/lie on named furniture, use `moveTo:{target:<name>}` plus the
  posture (or the sitting/lying pose).

---

<a id="categories"></a>
## 5. Categories

The valid `category` values (the single source of truth is
`SKILL_CATEGORIES` in `skills.js`) and their current counts:

| category | count | what it holds |
|---|---:|---|
| `locomotion` | 266 | walking, running, crawling, jumping, climbing, rolls, gait drills |
| `action` | 222 | daily-life mimes & object interactions (cook, clean, dress, use a phone…) |
| `gesture` | 113 | hand/arm signals, pointing, waves, claps, hands-on-hips, finger shapes |
| `exercise` | 70 | workouts, stretches, yoga, calisthenics |
| `sport` | 68 | sport-specific motions (tennis, boxing, basketball, golf…) |
| `posture` | 62 | floor/ground postures, lying, sitting on the floor, meditation poses |
| `dance` | 60 | dance moves & styles |
| `emotive` | 42 | expressive/emotional whole-body beats (cheer, bow, collapse, shrug) |
| `furniture` | 30 | sit-on / lie-on / stand-on furniture interactions |
| `head` | 12 | head/neck looks, nods, tilts |
| `lower-body` | 3 | the leg atomics (`move-leg`, `bend-knees`, `plant-foot`) |
| `upper-body` | 2 | the arm atomics (`move-arm`, `bend-elbow`) |
| `torso` | 1 | the torso atomic (`move-torso`) |

(Totals to 951. Unknown categories are *tolerated* by the loader — kept as-is, never
fatal — but stick to the list so the catalog groups cleanly.)

---

<a id="authoring"></a>
## 6. Authoring guide — add a new skill step by step

1. **Pick a name + decide atomic vs composite.** Lowercase-hyphenated, matching the
   folder. If it moves one joint group/primitive → **atomic** (no `subskills`). If
   it's a named behaviour built from primitives → **composite** (declare
   `subskills`).
2. **Create the folder + file:**
   ```bash
   mkdir -p .cursor/skills/my-skill
   $EDITOR .cursor/skills/my-skill/SKILL.md
   ```
3. **Write the frontmatter.** `name` = `my-skill`; a keyword-rich `description`
   (what + when + synonyms a user might say); the best-fitting `category`;
   `disable-model-invocation: true`; add `triggers:` for words that don't fit the
   prose; add `subskills:` if it's a composite.
4. **Write the body.** 1–3 sentences naming the **exact joints** + the convention,
   an optional `Composes:` line, a `## Recipes / Worked Actions` section with at
   least one **minified-JSON** example Action using real joint names, and a short
   `## Limits & posture` deferring cross-cutting checks to `balance-and-posture`.
5. **Keep it concise.** Front-load joints + examples; remember the injected-body
   budget.
6. **Verify selection.** The skill is picked up automatically (the loader reads the
   directory; the cache refreshes on restart, or set `BRAIN_SKILLS_NOCACHE=1`). Make
   sure your `description`/`triggers` contain the words a user would actually say —
   the selector scores against name + category + description + triggers. You can
   sanity-check the brain round-trip with `node scripts/test-brain.mjs "<command>"`.

> No code changes are ever needed to add a skill — the library is data. You only
> touch `skills.js` if you want to add a *new category* or change the loader itself.

### Copyable template

```markdown
---
name: my-skill
description: >
  <What it does + when to use it, third person, with the trigger words and
  synonyms a user would say.>
category: gesture
disable-model-invocation: true
# triggers: <extra, comma-separated words>
# subskills: [move-arm]          # composites only
---

# my-skill

<1–3 sentences: which exact rig joints + the convention (absolute local euler
degrees [x,y,z], applied XYZ).>

## Recipes / Worked Actions
- "<example command>" -> {"durationMs":700,"pose":{"RightUpperArm":[0,0,0]}}

## Limits & posture
<joint ranges; defer the cross-cutting checks to balance-and-posture>
```

---

<a id="worked"></a>
## 7. A worked example — a composite skill

Here is a real composite from the library, `jumping-jacks`
([`.cursor/skills/jumping-jacks/SKILL.md`](../.cursor/skills/jumping-jacks/SKILL.md)).
Note the `subskills:` list (its atomic building blocks), the `Composes:`-style note,
and the final copy-pasteable Action:

```markdown
---
name: jumping-jacks
description: Does jumping jacks in place via a looping sequence that springs the legs out and arms overhead, then back together, with a small root.y hop. Use when a command mentions jumping jacks, star jumps, do jacks, or the classic arms-and-legs-out exercise.
category: locomotion
disable-model-invocation: true
subskills: [move-leg, move-arm, bend-knees]
---
# jumping-jacks
The classic exercise: hop the feet apart while throwing the arms overhead, then hop back together. A looping `sequence` combining leg abduction, arms overhead, and a small `root.y` hop (which returns to 0, so looping is safe).

## How
- Use a `sequence` with `loop:true` (or a count). OUT frame: abduct the legs (`LeftUpLeg:[0,0,150]`,`RightUpLeg:[0,0,-150]`) and raise arms overhead (`LeftUpperArm:[0,0,-90]`,`RightUpperArm:[0,0,90]`) with a small hop (`root.y:0.1`). IN frame: legs and arms back to rest, `root.y:0`.
- `durationMs` ~700–900 per rep. No `moveTo` (it stays put).

## Example
- "do jumping jacks" -> {"durationMs":800,"say":"And one, and two!","sequence":{"loop":true,"frames":[{"t":0,"pose":{"LeftUpLeg":[0,0,180],"RightUpLeg":[0,0,180],"LeftUpperArm":[0,0,90],"RightUpperArm":[0,0,-90]},"root":{"y":0}},{"t":0.5,"pose":{"LeftUpLeg":[0,0,150],"RightUpLeg":[0,0,-150],"LeftUpperArm":[0,0,-90],"RightUpperArm":[0,0,90]},"root":{"y":0.1}},{"t":1,"pose":{"LeftUpLeg":[0,0,180],"RightUpLeg":[0,0,180],"LeftUpperArm":[0,0,90],"RightUpperArm":[0,0,-90]},"root":{"y":0}}]}}
```

When *"do jumping jacks"* arrives, the selector scores `jumping-jacks` highest, the
prompt injects its body **plus** the `move-leg` / `move-arm` / `bend-knees` atomics
(and `balance-and-posture`), and the brain composes the final `sequence`.

---

<a id="selection"></a>
## 8. Selection tips

The selector scores a command against each skill's **name + category + description +
trigger words** (token overlap, light stemming, substring matching like
`moonwalk ⊃ walk`). To make your skill reliably selected:

- Put the user's likely words **and synonyms** in the `description` (it doubles as
  the catalog line).
- Add a `triggers:` line for words that don't read naturally in prose.
- Pick the most fitting `category` (a category-word in the command adds points).
- Prefer a **specific** named skill over a generic primitive when both fit — the
  exact-name `+4` is what lets `squat`/`moonwalk`/`tennis-forehand` outrank
  `move-leg`/`move-arm`.

`balance-and-posture` is **always** included, so every physical Action gets the
grounding/joint-limit/balance check on top.
