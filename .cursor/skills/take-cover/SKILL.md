---
name: take-cover
description: Crouches the character low behind cover with the arms raised to protect the head. Use when the user says take cover, hide behind cover, brace, or crouch and protect your head.
category: action
disable-model-invocation: true
subskills: [bend-knees, move-leg, balance-and-posture]
---

# take-cover

Take cover: `posture:"crouch"` low, with the forearms up shielding the head (`*UpperArm` up + `*Forearm` folded).

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "take cover" -> {"durationMs":700,"posture":"crouch","pose":{"LeftUpperArm":[0,0,-120],"LeftForearm":[0,0,-120],"RightUpperArm":[0,0,120],"RightForearm":[0,0,120],"Head":[15,0,0]},"say":"Cover!"}
