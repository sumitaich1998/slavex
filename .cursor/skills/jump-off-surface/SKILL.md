---
name: jump-off-surface
description: Jumps the character off a surface down to the floor with some flair. Use when the user says jump off, jump down from the table, leap off that, or jump off the counter.
category: locomotion
disable-model-invocation: true
subskills: [move-leg, balance-and-posture]
---

# jump-off-surface

Jump off a surface: `posture:"stand"` to drop back to the floor (engine grounds the feet); arms can fly up for the leap (`*UpperArm`).

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "jump off the table" -> {"durationMs":800,"posture":"stand","pose":{"LeftUpperArm":[0,0,-90],"RightUpperArm":[0,0,90]},"say":"Geronimo!"}
