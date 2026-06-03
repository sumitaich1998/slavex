---
name: lie-and-look-up
description: Lies the character on its back gazing straight up at the ceiling or sky. Use when the user says lie down and look up, stare at the ceiling, lie back and gaze up, or look up while lying down.
category: posture
disable-model-invocation: true
subskills: [move-torso, move-leg, balance-and-posture]
---

# lie-and-look-up

Supine gaze: `posture:"lieBack"` with a neutral head; add a `lookAt` straight up so the eyes follow the ceiling.

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "lie down and look up" -> {"durationMs":1500,"posture":"lieBack","lookAt":[0,3,0],"say":"Looking up."}
