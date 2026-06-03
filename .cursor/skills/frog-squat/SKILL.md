---
name: frog-squat
description: Drops the character into a deep frog squat with the hands reaching toward the floor between the knees. Use when the user says frog squat, squat like a frog, or deep squat with hands down.
category: action
disable-model-invocation: true
subskills: [bend-knees, move-leg, balance-and-posture]
---

# frog-squat

Frog squat: `posture:"crouch"` deep, with the arms reaching down between the knees (`*UpperArm` forward).

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "do a frog squat" -> {"durationMs":1000,"posture":"crouch","pose":{"LeftUpperArm":[90,0,0],"RightUpperArm":[90,0,0],"Spine":[30,0,0]},"say":"Ribbit."}
