---
name: stand-on-table
description: Walks the character to the table and stands ON top of it. Use when the user says stand on the table, get up on the table, or climb up and stand on the table.
category: furniture
disable-model-invocation: true
subskills: [walk, balance-and-posture]
---

# stand-on-table

Stand ON the table: set `posture:"standOn"` and `moveTo:{"target":"tableTop"}` (the standable surface from `state.surfaces`). The engine walks there and lifts the feet onto its top — never set `root.y`.

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "stand on the table" -> {"durationMs":2300,"posture":"standOn","moveTo":{"target":"tableTop"},"say":"Up on the table!"}
