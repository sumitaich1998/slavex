---
name: hands-on-hips
description: Plants both hands on the hips with elbows out in an akimbo power stance. Use when the command mentions hands on hips, akimbo, "put your hands on your hips", power stance, superhero pose, or standing arms-akimbo.
category: gesture
disable-model-invocation: true
subskills: [move-arm, bend-elbow]
---

# Hands on Hips

Both hands at the hips, elbows winged out — a confident akimbo stance.

## How
- Angle the upper arms down and out a little: `LeftUpperArm:[20,0,55]`,
  `RightUpperArm:[20,0,-55]`.
- Fold the elbows so the hands come forward to the hips: `LeftForearm:[0,0,-110]`,
  `RightForearm:[0,0,110]`.

## Example
- "put your hands on your hips" -> {"durationMs":700,"say":"Well now.","pose":{"LeftUpperArm":[20,0,55],"RightUpperArm":[20,0,-55],"LeftForearm":[0,0,-110],"RightForearm":[0,0,110]}}
