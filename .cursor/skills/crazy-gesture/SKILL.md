---
name: crazy-gesture
description: Circles a finger at the temple to call someone crazy or cuckoo. Use when the command mentions crazy, cuckoo, loco, he is nuts, screw loose, or circle your finger at your temple.
category: gesture
disable-model-invocation: true
subskills: [move-arm, move-hand-and-fingers]
---

# Crazy Gesture

Point a finger up at the temple and circle it round and round.

## How
- Index to the temple: RightUpperArm:[55,0,-30], RightForearm:[0,0,150], index out.
- Circle: small wrist circles (RightHand). loop:2.

## Example
- "he is crazy" -> {"durationMs":1500,"say":"A bit cuckoo, that one.","sequence":{"loop":2,"frames":[{"t":0,"pose":{"RightIndex1":[0,0,0],"RightIndex2":[0,0,0],"RightIndex3":[0,0,0],"RightMiddle1":[80,0,0],"RightMiddle2":[80,0,0],"RightMiddle3":[70,0,0],"RightRing1":[80,0,0],"RightRing2":[80,0,0],"RightRing3":[70,0,0],"RightPinky1":[80,0,0],"RightPinky2":[80,0,0],"RightPinky3":[70,0,0],"RightThumb1":[60,0,40],"RightThumb2":[50,0,0],"RightUpperArm":[55,0,-30],"RightForearm":[0,0,150],"RightHand":[0,0,18]}},{"t":0.5,"pose":{"RightHand":[0,0,-18]}},{"t":1,"pose":{"RightHand":[0,0,18]}}]}}
