---
name: thumbs-up-and-nod
description: Gives a thumbs-up while nodding in approval, sounds good. Use when the command mentions thumbs up and nod, approve, sounds good, looks great, or agree with a thumbs up.
category: gesture
disable-model-invocation: true
subskills: [move-hand-and-fingers, move-arm, move-head-and-neck]
---

# Thumbs Up and Nod

Raise a thumbs-up and nod the head yes in approval.

## How
- Thumbs up: fist with the thumb extended (move-hand-and-fingers), arm forward.
- Nod yes: rock the head (move-head-and-neck). loop:2.

## Example
- "thumbs up and nod" -> {"durationMs":1500,"say":"Looks great to me.","sequence":{"loop":2,"frames":[{"t":0,"pose":{"RightIndex1":[80,0,0],"RightIndex2":[80,0,0],"RightIndex3":[70,0,0],"RightMiddle1":[80,0,0],"RightMiddle2":[80,0,0],"RightMiddle3":[70,0,0],"RightRing1":[80,0,0],"RightRing2":[80,0,0],"RightRing3":[70,0,0],"RightPinky1":[80,0,0],"RightPinky2":[80,0,0],"RightPinky3":[70,0,0],"RightThumb1":[0,0,40],"RightThumb2":[0,0,0],"RightThumb3":[0,0,0],"RightUpperArm":[70,0,-10],"RightForearm":[0,0,70],"Neck":[-6,0,0],"Head":[-10,0,0]}},{"t":0.5,"pose":{"Neck":[8,0,0],"Head":[14,0,0]}},{"t":1,"pose":{"Neck":[-6,0,0],"Head":[-10,0,0]}}]}}
