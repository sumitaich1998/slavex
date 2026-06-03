---
name: stand-on-island
description: Walks the character to the kitchen island and stands ON top of it. Use when the user says stand on the kitchen island, get up on the kitchen island, or climb up and stand on the kitchen island.
category: furniture
disable-model-invocation: true
subskills: [walk, balance-and-posture]
---

# stand-on-island

Stand ON the kitchen island: set `posture:"standOn"` and `moveTo:{"target":"islandTop"}` (the standable surface from `state.surfaces`). The engine walks there and lifts the feet onto its top — never set `root.y`.

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "stand on the kitchen island" -> {"durationMs":2300,"posture":"standOn","moveTo":{"target":"islandTop"},"say":"King of the island."}
