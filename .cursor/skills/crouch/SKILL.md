---
name: crouch
description: Crouches the character down low on bent knees, staying on the balls of the feet. Use when the user says crouch, crouch down, get into a crouch, or squat down low on your feet.
category: posture
disable-model-invocation: true
subskills: [bend-knees, move-leg, balance-and-posture]
---

# crouch

Crouch: set `posture:"crouch"` and the engine grounds the feet and lowers the body on bent knees — no `root.y`.

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "crouch down" -> {"durationMs":900,"posture":"crouch","say":"Crouching."}
