---
name: rock-on-horns
description: Throws up the rock-on horns with index and pinky extended and the middle and ring fingers curled. Use when the command mentions rock on, horns, "devil horns", metal sign, "rock and roll" hand, or the sign of the horns.
category: gesture
disable-model-invocation: true
subskills: [move-arm, move-hand-and-fingers]
---

# Rock On (Horns)

Index and pinky extended like horns; middle and ring curled; thumb folded over.

## How (right hand; mirror to Left with thumb Z `-40`)
- Raise the hand up: `RightUpperArm:[20,0,55]`, `RightForearm:[0,0,95]`.
- Extend index and pinky (`[0,0,0]` each segment); curl middle and ring
  `[80,0,0]/[80,0,0]/[70,0,0]`; fold thumb `RightThumb1:[55,0,40]`.

## Example
- "rock on" -> {"durationMs":600,"say":"Rock on!","pose":{"RightUpperArm":[20,0,55],"RightForearm":[0,0,95],"RightIndex1":[0,0,0],"RightIndex2":[0,0,0],"RightIndex3":[0,0,0],"RightPinky1":[0,0,0],"RightPinky2":[0,0,0],"RightPinky3":[0,0,0],"RightMiddle1":[80,0,0],"RightMiddle2":[80,0,0],"RightMiddle3":[70,0,0],"RightRing1":[80,0,0],"RightRing2":[80,0,0],"RightRing3":[70,0,0],"RightThumb1":[55,0,40]}}
