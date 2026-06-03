---
name: blow-kiss
description: Blows a kiss, touching the fingers to the lips then sweeping the hand outward. Use when the command mentions blow a kiss, blow kisses, mwah, or send a kiss.
category: emotive
disable-model-invocation: true
subskills: [move-arm, bend-elbow, move-hand-and-fingers]
---
# Blow Kiss

Touch the right hand to the lips, then sweep it out and away to send the kiss.

## How
- To lips: `RightUpperArm:[60,0,-20]`,`RightForearm:[0,0,140]` (hand at the mouth).
- Sweep out: open the arm forward (`RightUpperArm:[90,0,-10]`,`RightForearm:[0,0,20]`)
  then fully out (`RightUpperArm:[90,0,0]`,`RightForearm:[0,0,0]`). `loop:false`.

## Example
- "blow a kiss" -> `{"durationMs":1500,"say":"Mwah!","sequence":{"loop":false,"frames":[{"t":0,"pose":{"RightUpperArm":[60,0,-20],"RightForearm":[0,0,140]}},{"t":0.6,"pose":{"RightUpperArm":[90,0,-10],"RightForearm":[0,0,20]}},{"t":1,"pose":{"RightUpperArm":[90,0,0],"RightForearm":[0,0,0]}}]}}`
