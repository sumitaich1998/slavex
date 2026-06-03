---
name: two-thumbs-up
description: Gives a double thumbs-up with both fists and both thumbs raised for strong approval. Use when the command mentions two thumbs up, double thumbs up, both thumbs, "two thumbs way up", or enthusiastic approval with both hands.
category: gesture
disable-model-invocation: true
subskills: [move-arm, move-hand-and-fingers]
---

# Two Thumbs Up

Both fists up with both thumbs extended — big approval.

## How
- Both hands up and forward: `RightUpperArm:[70,0,10]`, `LeftUpperArm:[70,0,-10]`,
  `RightForearm:[0,0,50]`, `LeftForearm:[0,0,-50]`.
- Both fists (curl all four fingers `[80,0,0]/[80,0,0]/[70,0,0]`), both thumbs
  extended up (`RightThumb1:[0,0,40]`, `LeftThumb1:[0,0,-40]`).

## Example
- "two thumbs up" -> {"durationMs":650,"say":"Two thumbs up!","pose":{"RightUpperArm":[70,0,10],"LeftUpperArm":[70,0,-10],"RightForearm":[0,0,50],"LeftForearm":[0,0,-50],"RightIndex1":[80,0,0],"RightIndex2":[80,0,0],"RightIndex3":[70,0,0],"RightMiddle1":[80,0,0],"RightMiddle2":[80,0,0],"RightMiddle3":[70,0,0],"RightRing1":[80,0,0],"RightRing2":[80,0,0],"RightRing3":[70,0,0],"RightPinky1":[80,0,0],"RightPinky2":[80,0,0],"RightPinky3":[70,0,0],"RightThumb1":[0,0,40],"LeftIndex1":[80,0,0],"LeftIndex2":[80,0,0],"LeftIndex3":[70,0,0],"LeftMiddle1":[80,0,0],"LeftMiddle2":[80,0,0],"LeftMiddle3":[70,0,0],"LeftRing1":[80,0,0],"LeftRing2":[80,0,0],"LeftRing3":[70,0,0],"LeftPinky1":[80,0,0],"LeftPinky2":[80,0,0],"LeftPinky3":[70,0,0],"LeftThumb1":[0,0,-40]}}
