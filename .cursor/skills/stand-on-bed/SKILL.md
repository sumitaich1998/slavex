---
name: stand-on-bed
description: Walks the character to the bed and stands ON top of it. Use when the user says stand on the bed, get up on the bed, or climb up and stand on the bed.
category: furniture
disable-model-invocation: true
subskills: [walk, balance-and-posture]
---

# stand-on-bed

Stand ON the bed: set `posture:"standOn"` and `moveTo:{"target":"bedTop"}` (the standable surface from `state.surfaces`). The engine walks there and lifts the feet onto its top — never set `root.y`.

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "stand on the bed" -> {"durationMs":2300,"posture":"standOn","moveTo":{"target":"bedTop"},"say":"Bouncy!"}
