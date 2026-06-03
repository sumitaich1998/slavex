---
name: dismount
description: Dismounts the character from a surface, landing in a standing pose on the floor. Use when the user says dismount, get off and stick the landing, or come off the surface.
category: locomotion
disable-model-invocation: true
subskills: [move-leg, balance-and-posture]
---

# dismount

Dismount to the floor: `posture:"stand"` (engine grounds the feet) with the arms out for the landing (`*UpperArm`).

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "dismount" -> {"durationMs":900,"posture":"stand","pose":{"LeftUpperArm":[0,0,0],"RightUpperArm":[0,0,0]},"say":"Stuck the landing!"}
