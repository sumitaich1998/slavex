---
name: genuflect
description: Briefly drops the character to one knee in a quick genuflect and rises again. Use when the user says genuflect, quickly take a knee, or briefly drop to one knee.
category: action
disable-model-invocation: true
subskills: [move-leg, balance-and-posture]
---

# genuflect

Quick genuflect: `posture:"kneel"` touching one knee down with the other foot planted, held briefly. Pair with a short duration.

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "genuflect" -> {"durationMs":900,"posture":"kneel","pose":{"RightUpLeg":[90,0,0],"RightLeg":[80,0,0],"Head":[12,0,0]},"say":"🙏"}
