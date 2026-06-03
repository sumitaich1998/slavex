---
name: thumbs-sideways
description: Holds a thumb out sideways and rocks it to mean so-so or meh. Use when the command mentions so-so, meh, kind of, thumb sideways, mixed feelings, or it was okay.
category: gesture
disable-model-invocation: true
subskills: [move-hand-and-fingers, rotate-wrist]
---

# Thumbs Sideways

Hold a fist out with the thumb extended sideways and rock it side to side.

## How
- Fist with thumb out, arm forward: RightUpperArm:[80,0,0], RightForearm:[0,0,15].
- Rock: tilt the wrist (RightHand Z) one way then the other. loop:2.

## Example
- "eh, so-so" -> {"durationMs":1500,"say":"Eh, so-so.","sequence":{"loop":2,"frames":[{"t":0,"pose":{"RightIndex1":[80,0,0],"RightIndex2":[80,0,0],"RightIndex3":[70,0,0],"RightMiddle1":[80,0,0],"RightMiddle2":[80,0,0],"RightMiddle3":[70,0,0],"RightRing1":[80,0,0],"RightRing2":[80,0,0],"RightRing3":[70,0,0],"RightPinky1":[80,0,0],"RightPinky2":[80,0,0],"RightPinky3":[70,0,0],"RightThumb1":[0,0,40],"RightThumb2":[0,0,0],"RightThumb3":[0,0,0],"RightUpperArm":[80,0,0],"RightForearm":[0,0,15],"RightHand":[0,0,20]}},{"t":0.5,"pose":{"RightHand":[0,0,-20]}},{"t":1,"pose":{"RightHand":[0,0,20]}}]}}
