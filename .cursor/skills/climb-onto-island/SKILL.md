---
name: climb-onto-island
description: Walks the character to the island and climbs up onto it. Use when the user says climb onto the island, get up onto the island, or clamber up on the island.
category: locomotion
disable-model-invocation: true
subskills: [walk, move-leg, balance-and-posture]
---

# climb-onto-island

Climb onto the island: `posture:"standOn"` + `moveTo:{"target":"islandTop"}` from `state.surfaces`. The engine travels there and settles the body on top — no `root.y`.

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "climb onto the island" -> {"durationMs":2600,"posture":"standOn","moveTo":{"target":"islandTop"},"say":"On the island."}
