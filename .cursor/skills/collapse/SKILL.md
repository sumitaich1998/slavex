---
name: collapse
description: Collapses the character to the floor in an exhausted heap, face down. Use when the user says collapse, flop down exhausted, crumple to the floor, or just give out and drop.
category: action
disable-model-invocation: true
subskills: [move-torso, move-leg, balance-and-posture]
---

# collapse

Exhausted collapse: a quick drop to `posture:"lieFront"` with the limbs slack.

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "collapse on the floor" -> {"durationMs":800,"posture":"lieFront","pose":{"LeftUpperArm":[0,0,60],"RightUpperArm":[0,0,-60]},"say":"I'm done."}
