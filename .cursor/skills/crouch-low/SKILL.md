---
name: crouch-low
description: Crouches the character down very low and compact, knees deeply bent and torso folded over. Use when the user says crouch low, get really low, deep crouch, or scrunch down low.
category: posture
disable-model-invocation: true
subskills: [bend-knees, move-leg, balance-and-posture]
---

# crouch-low

Deep low crouch: `posture:"crouch"` with the torso folded over the knees (`Spine`/`Chest` +X) for a very compact, low shape.

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "crouch down low" -> {"durationMs":900,"posture":"crouch","pose":{"Spine":[30,0,0],"Chest":[20,0,0],"Head":[10,0,0]},"say":"Down low."}
