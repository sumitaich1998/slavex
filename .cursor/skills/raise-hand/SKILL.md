---
name: raise-hand
description: Raises one arm straight up with an open hand to ask a question or volunteer. Use when the command mentions raise your hand, put your hand up, "I have a question", volunteer, "pick me", or raising a hand to be called on.
category: gesture
disable-model-invocation: true
subskills: [move-arm]
---

# Raise Hand

One arm straight up overhead, open hand, as if asking to be called on.

## How (right hand; mirror to Left: `LeftUpperArm:[10,0,-85]`)
- Raise the arm nearly straight up, slightly forward: `RightUpperArm:[10,0,85]`,
  `RightForearm:[0,0,0]`.
- Open hand, fingers extended (leave at rest-extended), thumb out
  (`RightThumb1:[0,0,40]`).

## Example
- "raise your hand" -> {"durationMs":700,"say":"Ooh, I have a question!","pose":{"RightUpperArm":[10,0,85],"RightForearm":[0,0,0],"RightHand":[0,0,0],"RightThumb1":[0,0,40]}}
