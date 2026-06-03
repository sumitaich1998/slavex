---
name: stand-on-desk
description: Walks the character to the desk and stands ON top of it. Use when the user says stand on the desk, get up on the desk, or climb up and stand on the desk.
category: furniture
disable-model-invocation: true
subskills: [walk, balance-and-posture]
---

# stand-on-desk

Stand ON the desk: set `posture:"standOn"` and `moveTo:{"target":"deskTop"}` (the standable surface from `state.surfaces`). The engine walks there and lifts the feet onto its top — never set `root.y`.

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "stand on the desk" -> {"durationMs":2300,"posture":"standOn","moveTo":{"target":"deskTop"},"say":"Standing on the desk."}
