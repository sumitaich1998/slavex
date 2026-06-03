---
name: belly-flop
description: Drops the character forward into a flat belly flop onto the floor, face down. Use when the user says belly flop, flop down on your stomach, or dive flat onto the floor.
category: action
disable-model-invocation: true
subskills: [move-torso, move-leg, balance-and-posture]
---

# belly-flop

Belly flop: a fast drop to `posture:"lieFront"` with arms forward. Short duration for the splat.

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "do a belly flop" -> {"durationMs":700,"posture":"lieFront","pose":{"LeftUpperArm":[0,0,-90],"RightUpperArm":[0,0,90]},"say":"Floomp!"}
