---
name: cover-eyes
description: Raises both hands to cover the eyes, as in "I can't look". Use when the command mentions cover your eyes, hide your eyes, "I can't look", peekaboo, shield the eyes, or hands over the eyes.
category: gesture
disable-model-invocation: true
subskills: [move-arm, bend-elbow]
---

# Cover Eyes

Both hands come up flat over the eyes.

## How
- Bring both hands up to the face at eye height: `LeftUpperArm:[45,0,35]`,
  `RightUpperArm:[45,0,-35]`, `LeftForearm:[0,0,-140]`, `RightForearm:[0,0,140]`.
- Hands flat, fingers extended.

## Example
- "cover your eyes" -> {"durationMs":700,"say":"I can't look!","pose":{"LeftUpperArm":[45,0,35],"RightUpperArm":[45,0,-35],"LeftForearm":[0,0,-140],"RightForearm":[0,0,140],"LeftIndex1":[0,0,0],"RightIndex1":[0,0,0],"LeftMiddle1":[0,0,0],"RightMiddle1":[0,0,0]}}
