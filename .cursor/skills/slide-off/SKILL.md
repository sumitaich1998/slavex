---
name: slide-off
description: Slides the character off a surface down to the floor. Use when the user says slide off, slide down off the counter, or scoot off and down to the floor.
category: locomotion
disable-model-invocation: true
subskills: [move-leg, balance-and-posture]
---

# slide-off

Slide off a surface: `posture:"stand"`; the engine grounds the feet on the floor as the body comes off the edge.

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "slide off the counter" -> {"durationMs":1300,"posture":"stand","say":"Sliding off."}
