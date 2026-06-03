---
name: nod-and-point
description: Points at something and nods in agreement at the same time, that one yes. Use when the command mentions point and nod, that one yes, agree and point, or nod toward it.
category: gesture
disable-model-invocation: true
subskills: [move-hand-and-fingers, move-arm, move-head-and-neck]
---

# Nod and Point

Extend the index finger toward something and nod the head yes at it.

## How
- Point forward: RightUpperArm:[85,0,0], index extended (move-hand-and-fingers).
- Nod: rock the head down/up (move-head-and-neck). loop:2.

## Example
- "point and nod at it" -> {"durationMs":1500,"say":"That one, yes.","sequence":{"loop":2,"frames":[{"t":0,"pose":{"RightIndex1":[0,0,0],"RightIndex2":[0,0,0],"RightIndex3":[0,0,0],"RightMiddle1":[80,0,0],"RightMiddle2":[80,0,0],"RightMiddle3":[70,0,0],"RightRing1":[80,0,0],"RightRing2":[80,0,0],"RightRing3":[70,0,0],"RightPinky1":[80,0,0],"RightPinky2":[80,0,0],"RightPinky3":[70,0,0],"RightThumb1":[60,0,40],"RightThumb2":[50,0,0],"RightUpperArm":[85,0,-5],"RightForearm":[0,0,10],"Neck":[-6,0,0],"Head":[-10,0,0]}},{"t":0.5,"pose":{"Neck":[8,0,0],"Head":[14,0,0]}},{"t":1,"pose":{"Neck":[-6,0,0],"Head":[-10,0,0]}}]}}
