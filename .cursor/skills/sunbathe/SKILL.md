---
name: sunbathe
description: Lies the character on its back sunbathing, hands behind the head. Use when the user says sunbathe, tan, lie out in the sun, soak up the sun, or relax with hands behind your head.
category: posture
disable-model-invocation: true
subskills: [move-arm, move-leg, balance-and-posture]
---

# sunbathe

Sunbathing: `posture:"lieBack"` with hands behind the head (`*UpperArm` up + `*Forearm` folded).

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "sunbathe on the floor" -> {"durationMs":1600,"posture":"lieBack","pose":{"LeftUpperArm":[0,0,-100],"LeftForearm":[0,0,-130],"RightUpperArm":[0,0,100],"RightForearm":[0,0,130]},"say":"Catching some rays."}
