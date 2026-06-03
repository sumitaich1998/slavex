---
name: thumbs-down
description: Makes a fist with the thumb extended and the hand turned down to signal disapproval. Use when the command mentions thumbs down, thumbs-down, dislike, disapprove, "boo", "no good", or a negative thumb.
category: gesture
disable-model-invocation: true
subskills: [move-hand-and-fingers, move-arm]
---

# Thumbs Down

A fist with the thumb out and the arm turned down — disapproval.

## How (right hand; mirror to Left with thumb Z `-40`)
- Lower the arm down and forward and flex the wrist down so the thumb aims at the
  floor: `RightUpperArm:[30,0,-20]`, `RightForearm:[0,0,35]`, `RightHand:[30,0,0]`.
- Curl index/middle/ring/pinky `[80,0,0]/[80,0,0]/[70,0,0]`.
- Extend the thumb: `RightThumb1:[0,0,40]`, `RightThumb2:[0,0,0]`.

## Example
- "thumbs down" -> {"durationMs":600,"say":"Boo. No good.","pose":{"RightUpperArm":[30,0,-20],"RightForearm":[0,0,35],"RightHand":[30,0,0],"RightIndex1":[80,0,0],"RightIndex2":[80,0,0],"RightIndex3":[70,0,0],"RightMiddle1":[80,0,0],"RightMiddle2":[80,0,0],"RightMiddle3":[70,0,0],"RightRing1":[80,0,0],"RightRing2":[80,0,0],"RightRing3":[70,0,0],"RightPinky1":[80,0,0],"RightPinky2":[80,0,0],"RightPinky3":[70,0,0],"RightThumb1":[0,0,40],"RightThumb2":[0,0,0]}}
