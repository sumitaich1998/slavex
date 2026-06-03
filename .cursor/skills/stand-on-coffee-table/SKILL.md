---
name: stand-on-coffee-table
description: Walks the character to the coffee table and stands ON top of it. Use when the user says stand on the coffee table, get up on the coffee table, or climb up and stand on the coffee table.
category: furniture
disable-model-invocation: true
subskills: [walk, balance-and-posture]
---

# stand-on-coffee-table

Stand ON the coffee table: set `posture:"standOn"` and `moveTo:{"target":"coffeeTableTop"}` (the standable surface from `state.surfaces`). The engine walks there and lifts the feet onto its top — never set `root.y`.

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "stand on the coffee table" -> {"durationMs":2300,"posture":"standOn","moveTo":{"target":"coffeeTableTop"},"say":"On the coffee table."}
