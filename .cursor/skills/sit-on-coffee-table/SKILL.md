---
name: sit-on-coffee-table
description: Walks the character to the coffee table and sits on it. Use when the user says sit on the coffee table, or take a seat on the coffee table.
category: furniture
disable-model-invocation: true
subskills: [walk, move-leg, balance-and-posture]
---

# sit-on-coffee-table

Sit on the coffee table: `posture:"sit"` + `moveTo:{"target":"coffeeTableTop"}`; the engine grounds the hips on its low top.

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "sit on the coffee table" -> {"durationMs":2300,"posture":"sit","moveTo":{"target":"coffeeTableTop"},"say":"Down low here."}
