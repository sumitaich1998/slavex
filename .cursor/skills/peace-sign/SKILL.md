---
name: peace-sign
description: Raises a hand showing the V peace/victory sign with index and middle fingers up and splayed. Use when the command mentions peace sign, peace, victory sign, V sign, "two fingers up", or flashing a peace/victory gesture.
category: gesture
disable-model-invocation: true
subskills: [move-hand-and-fingers, move-arm]
---

# Peace Sign (V)

Index and middle fingers up and splayed into a V; the other fingers and thumb
curled in.

## How (right hand; mirror to Left with thumb Z `-40`)
- Raise the hand up by the head: `RightUpperArm:[40,0,40]`, `RightForearm:[0,0,95]`.
- Index and middle extended and splayed apart on Z: `RightIndex1:[0,0,-12]`,
  `RightMiddle1:[0,0,12]` (segments 2 & 3 `[0,0,0]`).
- Curl ring/pinky `[80,0,0]/[80,0,0]/[70,0,0]`; tuck thumb `RightThumb1:[55,0,40]`.

## Example
- "give a peace sign" -> {"durationMs":600,"say":"Peace!","pose":{"RightUpperArm":[40,0,40],"RightForearm":[0,0,95],"RightIndex1":[0,0,-12],"RightIndex2":[0,0,0],"RightIndex3":[0,0,0],"RightMiddle1":[0,0,12],"RightMiddle2":[0,0,0],"RightMiddle3":[0,0,0],"RightRing1":[80,0,0],"RightRing2":[80,0,0],"RightRing3":[70,0,0],"RightPinky1":[80,0,0],"RightPinky2":[80,0,0],"RightPinky3":[70,0,0],"RightThumb1":[55,0,40]}}
