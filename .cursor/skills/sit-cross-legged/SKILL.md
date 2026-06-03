---
name: sit-cross-legged
description: Sits the character on the floor with the legs crossed (tailor / criss-cross). Use when the user says sit cross-legged, crossed legs, tailor sit, indian style, or criss-cross applesauce.
category: posture
disable-model-invocation: true
subskills: [move-leg, balance-and-posture]
---

# sit-cross-legged

Cross-legged floor sit: `posture:"sitFloor"` with the thighs flexed and shins folded/crossed (`*UpLeg`/`*Leg`).

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "sit cross-legged" -> {"durationMs":1200,"posture":"sitFloor","pose":{"LeftUpLeg":[75,0,0],"LeftLeg":[125,0,0],"RightUpLeg":[75,0,0],"RightLeg":[125,0,0]},"say":"Criss-cross."}
