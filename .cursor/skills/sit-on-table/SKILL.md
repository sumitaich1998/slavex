---
name: sit-on-table
description: Walks the character to the table and sits on top of it (rather than standing). Use when the user says sit on the table, sit up on the table, or take a seat on the table.
category: furniture
disable-model-invocation: true
subskills: [walk, move-leg, balance-and-posture]
---

# sit-on-table

Sit on the table: `posture:"sit"` + `moveTo:{"target":"tableTop"}`; the engine grounds the hips on the table top. (To STAND on it, use `posture:"standOn"`.)

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "sit on the table" -> {"durationMs":2400,"posture":"sit","moveTo":{"target":"tableTop"},"say":"Sitting on the table."}
