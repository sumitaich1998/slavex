---
name: get-up-from-floor
description: Stands the character up from sitting or lying on the floor. Use when the user says get up from the floor, get up off the ground, stand up from the floor, or rise from the floor.
category: posture
disable-model-invocation: true
subskills: [sit-and-stand, move-leg, balance-and-posture]
---

# get-up-from-floor

Stand up from the floor: set `posture:"stand"` and the engine grounds the feet and lifts the body up from any sit/lie. No `root.y`.

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "get up off the floor" -> {"durationMs":1300,"posture":"stand","say":"Up I get."}
