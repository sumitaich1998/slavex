---
name: reclining-butterfly
description: Reclines the character on its back with the soles of the feet together and knees dropped open (reclining bound angle pose). Use when the user says reclining butterfly, supta baddha konasana, or lie back with soles together.
category: posture
disable-model-invocation: true
subskills: [move-leg, balance-and-posture]
---

# reclining-butterfly

Reclining butterfly: `posture:"lieBack"` with the soles together and the knees dropped open (hips flexed + abducted, `*UpLeg`/`*Leg`).

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "do reclining butterfly" -> {"durationMs":1500,"posture":"lieBack","pose":{"LeftUpLeg":[60,0,130],"LeftLeg":[120,0,0],"RightUpLeg":[60,0,-130],"RightLeg":[120,0,0]},"say":"Open and easy."}
