---
name: shush
description: Brings the index finger up to the lips for a "shh" be-quiet gesture. Use when the command mentions shush, shh, "be quiet", "quiet down", "hush", finger to lips, or telling someone to be silent.
category: gesture
disable-model-invocation: true
subskills: [move-arm, move-hand-and-fingers, move-head-and-neck]
---

# Shush

Index finger up to the lips — "shhh, be quiet".

## How (right hand; mirror to Left with thumb Z `-40`)
- Fold the arm so the hand is at the mouth: `RightUpperArm:[45,0,25]`,
  `RightForearm:[0,0,140]`.
- Index extended upward to the lips (`[0,0,0]` all segments); curl
  middle/ring/pinky `[80,0,0]/[80,0,0]/[70,0,0]`; tuck thumb `RightThumb1:[55,0,40]`.
- Optionally tip the head slightly.

## Example
- "shush" -> {"durationMs":700,"say":"Shhh.","pose":{"RightUpperArm":[45,0,25],"RightForearm":[0,0,140],"Head":[6,0,0],"RightIndex1":[0,0,0],"RightIndex2":[0,0,0],"RightIndex3":[0,0,0],"RightMiddle1":[80,0,0],"RightMiddle2":[80,0,0],"RightMiddle3":[70,0,0],"RightRing1":[80,0,0],"RightRing2":[80,0,0],"RightRing3":[70,0,0],"RightPinky1":[80,0,0],"RightPinky2":[80,0,0],"RightPinky3":[70,0,0],"RightThumb1":[55,0,40]}}
