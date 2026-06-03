---
name: crossed-fingers
description: Crosses the index and middle fingers for luck or hope. Use when the command mentions crossed fingers, "fingers crossed", wish for luck, hope so, or crossing fingers.
category: gesture
disable-model-invocation: true
subskills: [move-hand-and-fingers]
---

# Crossed Fingers

Index up with the middle finger laid over it (an approximation of crossing) — the
luck/hope gesture.

## How (right hand; mirror to Left with thumb Z `-40`)
- Raise the hand: `RightUpperArm:[30,0,45]`, `RightForearm:[0,0,95]`.
- Index extended `[0,0,0]`; lay the middle over it with a slight curl plus a
  sideways tilt toward the index: `RightMiddle1:[15,0,-18]`, `RightMiddle2:[20,0,0]`.
- Curl ring/pinky `[80,0,0]/[80,0,0]/[70,0,0]`; fold thumb `RightThumb1:[55,0,40]`.

## Example
- "cross your fingers" -> {"durationMs":600,"say":"Fingers crossed!","pose":{"RightUpperArm":[30,0,45],"RightForearm":[0,0,95],"RightIndex1":[0,0,0],"RightIndex2":[0,0,0],"RightIndex3":[0,0,0],"RightMiddle1":[15,0,-18],"RightMiddle2":[20,0,0],"RightMiddle3":[0,0,0],"RightRing1":[80,0,0],"RightRing2":[80,0,0],"RightRing3":[70,0,0],"RightPinky1":[80,0,0],"RightPinky2":[80,0,0],"RightPinky3":[70,0,0],"RightThumb1":[55,0,40]}}
