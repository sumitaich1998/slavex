---
name: duck-down
description: Quickly ducks the character down into a crouch to avoid something overhead. Use when the user says duck down, duck under, dodge under, or drop to avoid something overhead.
category: action
disable-model-invocation: true
subskills: [bend-knees, move-leg, balance-and-posture]
---

# duck-down

Duck down: a fast drop to `posture:"crouch"` with the head tucked, to dip under something. Snappy duration.

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "duck down" -> {"durationMs":500,"posture":"crouch","pose":{"Head":[22,0,0],"Spine":[20,0,0]},"say":"Duck!"}
