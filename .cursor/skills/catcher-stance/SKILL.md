---
name: catcher-stance
description: Crouches the character into a baseball catcher stance, one hand up ready. Use when the user says catcher stance, crouch like a catcher, or get into a catching crouch.
category: action
disable-model-invocation: true
subskills: [bend-knees, move-leg, balance-and-posture]
---

# catcher-stance

Catcher's crouch: `posture:"crouch"` with one arm forward ready to catch (`*UpperArm` forward) and the other low.

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "get in a catcher stance" -> {"durationMs":900,"posture":"crouch","pose":{"LeftUpperArm":[90,0,0],"LeftForearm":[0,0,-40],"RightUpperArm":[30,0,-40]},"say":"Ready."}
