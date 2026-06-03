---
name: twist-left
description: Twists the upper body to the character's left without moving the feet. Use when the command mentions twist left, "twist to your left", rotate your torso left, turn your upper body left, or wringing the torso to the left.
category: gesture
disable-model-invocation: true
subskills: [move-torso]
---

# Twist Left

The chest rotates to the character's left while the feet stay put.

## How
- Axial rotation on Y (negative = to its left), split across `Spine` and `Chest`.
  To turn the whole body (feet too) use `turn-and-face` instead.

## Example
- "twist to your left" -> {"durationMs":700,"say":"Twisting left.","pose":{"Spine":[0,-22,0],"Chest":[0,-22,0]}}
