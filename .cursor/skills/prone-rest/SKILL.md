---
name: prone-rest
description: Lies the character face down resting with the head on the folded arms. Use when the user says rest on your stomach, lie on your belly and rest, or lie face down with your head on your arms.
category: posture
disable-model-invocation: true
subskills: [move-arm, move-leg, balance-and-posture]
---

# prone-rest

Prone rest: `posture:"lieFront"` with the arms folded under the head (`*UpperArm`/`*Forearm`) and the head turned to one side.

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "rest on your stomach" -> {"durationMs":1500,"posture":"lieFront","pose":{"LeftUpperArm":[120,0,30],"LeftForearm":[0,0,-120],"RightUpperArm":[120,0,-30],"RightForearm":[0,0,120],"Head":[0,35,0]},"say":"Resting."}
