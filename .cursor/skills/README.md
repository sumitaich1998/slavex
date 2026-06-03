# Motion Skills — authoring guide & template

These skills are the **brain's motion library**. Each one teaches the brain how to
pose/move part of the body (or perform a whole behaviour) using the rig's exact
joint convention. The brain (`server/brainPrompt.js`) uses **progressive
disclosure** so the library can grow to **100+ skills without slowing the brain**:

- it ALWAYS shows the model a cheap **one-line catalog** of *every* skill, and
- it injects the **full body** of only the few skills that score highest for the
  current command (bounded by count and a character budget).

So: a bigger, well-written library makes the brain **more accurate** while the
prompt stays **bounded**. To make that work, every skill MUST follow the template
below. The loader/selector lives in `server/skills.js`.

## Modular standard: atomic vs composite skills

The library is **layered** and built on **single responsibility + composition**, so
it stays small, accurate, and cheap to inject. There are two kinds of skill:

- **ATOMIC** skills — the building blocks. Each owns **one** thing and nothing else:
  - **Chain atomics** (one joint *group*): `move-arm`, `move-leg`,
    `move-hand-and-fingers`, `move-head-and-neck`, `move-torso`.
  - **Locomotion / posture atomics**: `walk`, `turn-and-face`, `sit-and-stand`,
    `balance-and-posture` (the always-on modifier).
  - **Micro-atomics** (one DOF / primitive, reused by many composites):
    `bend-knees`, `bend-elbow`, `rotate-wrist`, `shift-weight`, `plant-foot`.
    Each micro-atomic is a focused slice of a chain atomic and **defers to it** for
    full detail.
  - Atomics declare **no** `subskills` — they are leaves.
- **COMPOSITE** skills — higher-level actions (dances, sports, exercises,
  whole-body/multi-limb gestures, furniture, navigation). A composite **explains
  itself in terms of its atomic parts**, **declares** them with the `subskills:`
  frontmatter list (and optionally a `Composes: …` note in the body), and still
  ends with a final, copy-pasteable example `Action`.

**Composition (the `subskills` mechanism).** When a composite is the best match for
a command, the loader (`expandSubskills` in `server/skills.js`) also resolves the
bodies of the atomics it references and injects them as **building blocks** — so the
brain sees both the high-level recipe *and* the primitives it is made of. Resolution
is **one level deep** (atomics are leaves) and the whole injected set is
**hard-bounded** (see *Injection budget* below). The always-on **catalog** stays
names + descriptions only, so adding composites never bloats it.

> We deliberately **do not** explode into thousands of flat skills — that bloats the
> always-on catalog and dilutes selection. The goal is a **few dozen good
> composites over a handful of crisp atomics**, wired together with `subskills`.

### Injection budget (kept bounded)

`server/brainPrompt.js` injects, for each command: the **catalog of every skill**
(`name [category]`, adaptively compacted), then the **top ≤5 primary** skill bodies,
then the **referenced subskill** bodies — all capped at **≤8 total bodies** and
**≤9000 chars**, with `balance-and-posture` always reserved. Whole prompts stay well
under ~22k chars regardless of library size.

## Folder layout

```
.cursor/skills/<name>/SKILL.md
```

`<name>` is a lowercase-hyphenated id and MUST match the folder name.

## SKILL.md template

```markdown
---
name: <lowercase-hyphenated id; matches the folder name>      # e.g. move-arm, jumping-jacks
description: >
  Third-person "WHAT it does + WHEN to use it", packed with the trigger
  words/synonyms a user might say. This text is BOTH the catalog line and what
  the selector scores, so make it specific and keyword-rich.
category: <one of the categories below>
disable-model-invocation: true     # our prompt injects skills explicitly and boundedly;
                                   # this stops cursor-agent from auto-loading EVERY skill.
# triggers: roundhouse, snap kick, front kick   # OPTIONAL extra trigger words (comma-separated)
# subskills: [move-arm, move-torso]             # COMPOSITES ONLY: the atomic primitives this
#                                               # skill composes. Injected as building blocks.
---

# <name>

<1–3 sentences: which EXACT rig joints this uses and the angle convention
(ABSOLUTE local euler degrees [x,y,z], applied XYZ). Keep it concise.>

Composes: move-arm + move-torso       # COMPOSITES ONLY (optional but recommended):
                                      # name the atomics, mirroring the `subskills` field.

## Recipes / Worked Actions
- "<example command>" -> {"durationMs":700,"pose":{"<Joint>":[x,y,z]}}
- ...one or more MINIFIED-JSON example Actions using REAL joint names...

## Limits & posture
<joint ranges; defer the cross-cutting checks to balance-and-posture>
```

> **Atomic** skills omit `subskills`/`Composes` (they're leaves). **Composite**
> skills SHOULD declare `subskills` so the loader injects their building blocks.

### Frontmatter fields

| field | required | notes |
|---|---|---|
| `name` | yes | lowercase-hyphenated; matches the folder name |
| `description` | yes | third person, what + when, with trigger words/synonyms |
| `category` | yes | one of the categories below |
| `disable-model-invocation` | yes | always `true` (our catalog/bodies are authoritative) |
| `triggers` | no | extra comma-separated trigger words to sharpen selection |
| `subskills` | composites only | atomic skills this composes, e.g. `[move-arm, move-torso]`; the loader injects their bodies as building blocks (deduped, bounded). Atomics omit this. |

### Categories

`locomotion`, `furniture`, `gesture`, `upper-body`, `lower-body`, `head`,
`torso`, `action`, `sport`, `dance`, `exercise`, `emotive`, `posture`

## Body guidance

- Use the **exact rig joint names** (see `src/character/rig.js` → `JOINT_NAMES`).
- Angles are **ABSOLUTE local euler degrees `[x,y,z]`**, applied in `XYZ` order.
- Include at least one copy-pasteable **minified-JSON** example `Action`.
- Keep it **concise** — bodies are only injected when the skill is most relevant,
  and there is a global injected-body budget. Front-load joint names + examples.
- For locomotion, **walking always translates the body** via `moveTo` (never a
  leg "sequence"). To sit on / lie on named furniture, use
  `moveTo:{target:<furniture name>}` plus the sitting/lying pose.

## Movement & edge cases (trust the engine)

The movement **engine** (`src/character/PoseEngine.js` + `src/scene/Apartment.js`)
does the hard parts of locomotion, so skills should emit **simple intents** and let
the engine handle the rest:

- **No-clip pathfinding.** The engine routes the body **around walls/furniture and
  through doorways**. So for "go to the bedroom" emit `moveTo:{target:"<place>"}` —
  **do not** hand-author `x,z` waypoints that cut across a wall.
- **Auto-stand before walking.** If the body is sitting/lying and asked to move, the
  engine **stands it up first**. A bare `moveTo` is enough — no separate stand step
  (emitting one is harmless).
- **Stops adjacent.** When approaching named furniture/objects, the engine halts
  **next to** the target — don't subtract your own offset.

The edge-case skills that encode this (all composites over `walk`/`sit-and-stand`):
`navigate-to-place`, `approach-object`, `move-while-seated`,
`change-posture-then-move`, and `interrupt-or-change-action` (the newest Action
always replaces the one in progress — there is no separate cancel).

## Tips for good selection

The selector scores a command against each skill's **name + category +
description + trigger words** (token overlap, with light stemming and substring
matching, e.g. "moonwalk" ⊃ "walk"). `balance-and-posture` is always included.
To make your skill reliably selected:

- put the user's likely words (and synonyms) in the `description`;
- add a `triggers:` line for words that don't fit naturally in prose;
- pick the most fitting `category`.
