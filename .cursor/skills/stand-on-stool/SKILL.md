---
name: stand-on-stool
description: Walks the character to the stool and stands ON top of it. Use when the user says stand on the stool, get up on the stool, or climb up and stand on the stool.
category: furniture
disable-model-invocation: true
subskills: [walk, balance-and-posture]
---

# stand-on-stool

Stand ON the stool: set `posture:"standOn"` and `moveTo:{"target":"stoolTop"}` (the standable surface from `state.surfaces`). The engine walks there and lifts the feet onto its top — never set `root.y`.

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "stand on the stool" -> {"durationMs":2300,"posture":"standOn","moveTo":{"target":"stoolTop"},"say":"Up on the stool."}
