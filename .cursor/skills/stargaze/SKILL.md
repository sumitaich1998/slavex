---
name: stargaze
description: Lies the character on its back to gaze at the stars, hands behind the head. Use when the user says stargaze, look at the stars, watch the night sky, or lie back and look at the stars.
category: posture
disable-model-invocation: true
subskills: [move-arm, move-leg, balance-and-posture]
---

# stargaze

Stargazing: `posture:"lieBack"`, hands behind the head, eyes up (`lookAt`).

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "lie down and stargaze" -> {"durationMs":1600,"posture":"lieBack","pose":{"LeftUpperArm":[0,0,-100],"LeftForearm":[0,0,-130],"RightUpperArm":[0,0,100],"RightForearm":[0,0,130]},"lookAt":[0,4,1],"say":"So many stars."}
