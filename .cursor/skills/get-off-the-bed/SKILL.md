---
name: get-off-the-bed
description: Gets the character off the bed and back to standing on the floor. Use when the user says get off the bed, get out of bed, or off the bed.
category: locomotion
disable-model-invocation: true
subskills: [sit-and-stand, move-leg, balance-and-posture]
---

# get-off-the-bed

Get off the bed: set `posture:"stand"`; the engine clears any lying/sitting on the bed and grounds the feet back on the floor.

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "get off the bed" -> {"durationMs":1500,"posture":"stand","say":"Up and off."}
