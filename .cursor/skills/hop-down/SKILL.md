---
name: hop-down
description: Hops the character down off a surface to the floor. Use when the user says hop down, hop off the table, jump down lightly, or hop off that.
category: locomotion
disable-model-invocation: true
subskills: [move-leg, balance-and-posture]
---

# hop-down

Hop down: `posture:"stand"` (the engine grounds the feet on the floor) — quick duration so it reads as a light hop off the surface.

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "hop down" -> {"durationMs":900,"posture":"stand","say":"Hop!"}
