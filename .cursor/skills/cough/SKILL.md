---
name: cough
description: Coughs into a fist with the torso and head jerking forward, a couple of times. Use when the command mentions cough, clear your throat, cough into your hand, or a coughing fit.
category: gesture
disable-model-invocation: true
subskills: [move-arm, move-head-and-neck, move-torso]
---

# Cough

Bring a fist to the mouth and cough, the torso and head jerking forward with each one.

## How
- Fist to mouth: RightUpperArm:[45,0,-20], RightForearm:[0,0,140].
- Cough: jerk Spine and head forward, then back. loop:2.

## Example
- "cough into your hand" -> {"durationMs":1400,"say":"Ahem! *cough*","sequence":{"loop":2,"frames":[{"t":0,"pose":{"RightIndex1":[80,0,0],"RightIndex2":[80,0,0],"RightIndex3":[70,0,0],"RightMiddle1":[80,0,0],"RightMiddle2":[80,0,0],"RightMiddle3":[70,0,0],"RightRing1":[80,0,0],"RightRing2":[80,0,0],"RightRing3":[70,0,0],"RightPinky1":[80,0,0],"RightPinky2":[80,0,0],"RightPinky3":[70,0,0],"RightThumb1":[55,0,40],"RightThumb2":[45,0,0],"RightUpperArm":[45,0,-20],"RightForearm":[0,0,140]}},{"t":0.5,"pose":{"Spine":[16,0,0],"Neck":[16,0,0],"Head":[14,0,0]}},{"t":1,"pose":{"Spine":[0,0,0],"Neck":[0,0,0],"Head":[0,0,0]}}]}}
