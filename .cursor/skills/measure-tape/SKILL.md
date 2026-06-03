---
name: measure-tape
description: Measures with a tape measure, pinning one end and pulling the tape out to the side. Use when the command mentions measure it, tape measure, measure the length, or pull out the tape.
category: action
disable-model-invocation: true
subskills: [move-arm, move-hand-and-fingers]
---

# Measure With a Tape

Pin one end of a tape with one hand and pull the case out to the side, then read it.

## How
- Pin the end: LeftUpperArm:[75,0,5], LeftForearm:[0,0,-15], index pressing.
- Pull out: right hand draws away to the side with a grip. loop:false.

## Example
- "measure the length" -> {"durationMs":1600,"say":"About a meter.","sequence":{"loop":false,"frames":[{"t":0,"pose":{"LeftIndex1":[0,0,0],"LeftIndex2":[0,0,0],"LeftIndex3":[0,0,0],"LeftMiddle1":[80,0,0],"LeftMiddle2":[80,0,0],"LeftMiddle3":[70,0,0],"LeftRing1":[80,0,0],"LeftRing2":[80,0,0],"LeftRing3":[70,0,0],"LeftPinky1":[80,0,0],"LeftPinky2":[80,0,0],"LeftPinky3":[70,0,0],"LeftThumb1":[60,0,-40],"LeftThumb2":[50,0,0],"LeftUpperArm":[75,0,5],"LeftForearm":[0,0,-15],"RightIndex1":[45,0,0],"RightMiddle1":[45,0,0],"RightRing1":[45,0,0],"RightPinky1":[45,0,0],"RightThumb1":[40,0,40],"RightUpperArm":[75,0,-5],"RightForearm":[0,0,15]}},{"t":1,"pose":{"RightUpperArm":[70,0,-40],"RightForearm":[0,0,20],"Neck":[0,-15,0],"Head":[0,-12,0]}}]}}
