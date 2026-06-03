---
name: tilt-head
description: Tilts the head to one side (ear toward shoulder) in a curious cock of the head. Use when the command mentions tilt your head, cock your head, "head to the side", curious tilt, quizzical, or leaning the head sideways.
category: head
disable-model-invocation: true
subskills: [move-head-and-neck]
---

# Tilt Head

The head rolls to one side, ear toward the shoulder — curiosity.

## How
- Roll on Z (positive = top of head toward its left, negative = toward its right),
  split a little onto `Neck`.
- Keep it gentle (within ~35 degrees).

## Example
- "tilt your head" -> {"durationMs":600,"say":"Hmm?","pose":{"Neck":[0,0,8],"Head":[0,0,18]}}
