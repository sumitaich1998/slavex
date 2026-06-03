---
name: look-right
description: Turns the head to gaze to the character's right. Use when the command mentions look right, glance right, "look to your right", turn your head right, or looking off to the right (head only, not the whole body).
category: head
disable-model-invocation: true
subskills: [move-head-and-neck]
---

# Look Right

The head turns to the character's right.

## How
- Yaw on Y (positive = look right), split across `Neck` and `Head`.
- For something far to the side, also turn the body with `turn-and-face`.

## Example
- "look to your right" -> {"durationMs":600,"say":"Looking right.","pose":{"Neck":[0,30,0],"Head":[0,30,0]}}
