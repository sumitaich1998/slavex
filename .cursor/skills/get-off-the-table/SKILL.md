---
name: get-off-the-table
description: Gets the character down off the table (or other standable surface) back to standing on the floor. Use when the user says get off the table, get down off the table, or get off the counter.
category: locomotion
disable-model-invocation: true
subskills: [sit-and-stand, move-leg, balance-and-posture]
---

# get-off-the-table

Get down off a surface: `posture:"stand"`; the engine drops the body off the surface and grounds the feet on the floor.

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "get off the table" -> {"durationMs":1600,"posture":"stand","say":"Down I come."}
