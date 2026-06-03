---
name: sit-on-toilet
description: Walks the character to the toilet and sits on it. Use when the user says sit on the toilet, use the toilet, or take a seat on the toilet.
category: furniture
disable-model-invocation: true
subskills: [walk, move-leg, balance-and-posture]
---

# sit-on-toilet

Sit on the toilet: `posture:"sit"` + `moveTo:{"target":"toiletSeat"}` (a sit anchor from `state.surfaces`); the engine seats the hips at the right height. No `root.y`.

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "sit on the toilet" -> {"durationMs":2400,"posture":"sit","moveTo":{"target":"toiletSeat"},"say":"One moment."}
