---
name: sit-on-desk
description: Walks the character to the desk and sits on top of it. Use when the user says sit on the desk, perch on the desk, or hop up and sit on the desk.
category: furniture
disable-model-invocation: true
subskills: [walk, move-leg, balance-and-posture]
---

# sit-on-desk

Sit on the desk: `posture:"sit"` + `moveTo:{"target":"deskTop"}`; the engine grounds the hips on the desk surface.

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "sit on the desk" -> {"durationMs":2400,"posture":"sit","moveTo":{"target":"deskTop"},"say":"On the desk."}
