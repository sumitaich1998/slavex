---
name: cover-ears
description: Raises both hands to cover the ears, as in "I'm not listening". Use when the command mentions cover your ears, plug your ears, "not listening", "la la la", block the ears, or hands over the ears.
category: gesture
disable-model-invocation: true
subskills: [move-arm, bend-elbow]
---

# Cover Ears

Both hands come up to the sides of the head over the ears.

## How
- Reach both hands up to the ears: `LeftUpperArm:[30,0,10]`, `RightUpperArm:[30,0,-10]`,
  `LeftForearm:[0,0,-150]`, `RightForearm:[0,0,150]`.
- Hands cupped/flat against the head.

## Example
- "cover your ears" -> {"durationMs":700,"say":"La la la, not listening!","pose":{"LeftUpperArm":[30,0,10],"RightUpperArm":[30,0,-10],"LeftForearm":[0,0,-150],"RightForearm":[0,0,150],"LeftIndex1":[0,0,0],"RightIndex1":[0,0,0]}}
