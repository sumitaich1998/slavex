---
name: kip-up
description: Performs a kip-up: snaps the character from lying on its back up to standing in one athletic move. Use when the user says kip up, kick up to your feet, or pop up from your back to standing.
category: action
disable-model-invocation: true
subskills: [sit-and-stand, move-leg, balance-and-posture]
---

# kip-up

Kip-up: from lying, set `posture:"stand"` with a very short duration so it snaps to the feet; arms swing for momentum (`*UpperArm`).

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "do a kip-up" -> {"durationMs":600,"posture":"stand","pose":{"LeftUpperArm":[0,0,-90],"RightUpperArm":[0,0,90]},"say":"Hyah!"}
