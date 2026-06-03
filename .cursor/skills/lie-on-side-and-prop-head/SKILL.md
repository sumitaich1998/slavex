---
name: lie-on-side-and-prop-head
description: Lies the character on its side, propped up on one elbow with the head resting on the hand. Use when the user says lounge on your side, lie on your side propped on your elbow, or recline on your side.
category: posture
disable-model-invocation: true
subskills: [move-arm, move-leg, balance-and-posture]
---

# lie-on-side-and-prop-head

Side recline: `posture:"lieSide"` with one arm propping the head (`*UpperArm` + folded `*Forearm`) and legs lightly stacked.

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "lie on your side propped on your elbow" -> {"durationMs":1500,"posture":"lieSide","pose":{"RightUpperArm":[60,0,-30],"RightForearm":[0,0,130],"LeftLeg":[15,0,0]},"say":"Lounging."}
