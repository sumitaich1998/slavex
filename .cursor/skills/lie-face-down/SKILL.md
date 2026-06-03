---
name: lie-face-down
description: Lies the character face down on its stomach (prone) on the floor. Use when the user says lie face down, lie on your stomach, lie on your belly, lie prone, or flop onto your front.
category: posture
disable-model-invocation: true
subskills: [move-torso, move-leg, balance-and-posture]
---

# lie-face-down

Lie PRONE (face down): set `posture:"lieFront"` and the engine grounds the body on its front. Arms can rest beside the head or under the chest.

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "lie face down" -> {"durationMs":1400,"posture":"lieFront","say":"On my stomach."}
