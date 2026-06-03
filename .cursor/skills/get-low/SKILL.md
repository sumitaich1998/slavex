---
name: get-low
description: Drops the character into a low crouch quickly to stay low. Use when the user says get low, stay low, keep your head down, or get down low fast.
category: posture
disable-model-invocation: true
subskills: [bend-knees, move-leg, balance-and-posture]
---

# get-low

Get low: a quick drop to `posture:"crouch"` with the head tucked (`Head` +X). Short duration.

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "get low" -> {"durationMs":600,"posture":"crouch","pose":{"Head":[18,0,0]},"say":"Staying low."}
