---
name: sit-on-island
description: Walks the character to the kitchen island and sits up on it. Use when the user says sit on the island, hop up on the island, or sit on the kitchen island.
category: furniture
disable-model-invocation: true
subskills: [walk, move-leg, balance-and-posture]
---

# sit-on-island

Sit on the island: `posture:"sit"` + `moveTo:{"target":"islandTop"}`; the engine grounds the hips on the island top.

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "sit on the island" -> {"durationMs":2400,"posture":"sit","moveTo":{"target":"islandTop"},"say":"Up on the island."}
