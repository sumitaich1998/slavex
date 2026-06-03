---
name: happy-baby
description: Folds the character into the yoga happy baby pose: on the back, knees pulled toward the armpits, hands reaching to the feet. Use when the user says happy baby, ananda balasana, or grab your feet on your back.
category: posture
disable-model-invocation: true
subskills: [move-leg, move-arm, balance-and-posture]
---

# happy-baby

Happy baby: `posture:"lieBack"` with the knees pulled wide toward the chest (`*UpLeg`/`*Leg` flexed) and the arms reaching up to grab the feet (`*UpperArm` up).

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "do happy baby pose" -> {"durationMs":1500,"posture":"lieBack","pose":{"LeftUpLeg":[120,0,150],"LeftLeg":[120,0,0],"RightUpLeg":[120,0,-150],"RightLeg":[120,0,0],"LeftUpperArm":[0,0,-90],"RightUpperArm":[0,0,90]},"say":"Happy baby!"}
