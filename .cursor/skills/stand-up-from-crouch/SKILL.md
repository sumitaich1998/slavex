---
name: stand-up-from-crouch
description: Stands the character up out of a crouch or squat. Use when the user says stand up from the crouch, rise out of the squat, or get up from crouching.
category: posture
disable-model-invocation: true
subskills: [sit-and-stand, move-leg, balance-and-posture]
---

# stand-up-from-crouch

Rise from a crouch: `posture:"stand"`; the engine extends the legs and grounds the feet.

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "stand up from the crouch" -> {"durationMs":900,"posture":"stand","say":"Standing tall."}
