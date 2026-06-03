---
name: look-left
description: Turns the head to gaze to the character's left. Use when the command mentions look left, glance left, "look to your left", turn your head left, or looking off to the left (head only, not the whole body).
category: head
disable-model-invocation: true
subskills: [move-head-and-neck]
---

# Look Left

The head turns to the character's left.

## How
- Yaw on Y (negative = look left), split across `Neck` and `Head`.
- For something far to the side, also turn the body with `turn-and-face`.

## Example
- "look to your left" -> {"durationMs":600,"say":"Looking left.","pose":{"Neck":[0,-30,0],"Head":[0,-30,0]}}
