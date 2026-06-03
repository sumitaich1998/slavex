---
name: count-down
description: Counts down on a raised hand, dropping the fingers from five to a fist. Use when the command mentions count down, five four three two one, countdown, blast off, or count it down.
category: gesture
disable-model-invocation: true
subskills: [move-hand-and-fingers, move-arm]
---

# Count Down

Raise an open hand and fold the fingers down one at a time from five to a fist.

## How
- Raise an open hand: RightUpperArm:[40,0,30], RightForearm:[0,0,95], all fingers extended.
- Curl pinky, then ring, middle, index+thumb to a fist. loop:false.

## Example
- "count down from five" -> {"durationMs":2600,"say":"Five, four, three, two, one!","sequence":{"loop":false,"frames":[{"t":0,"pose":{"RightUpperArm":[40,0,30],"RightForearm":[0,0,95],"RightIndex1":[0,0,0],"RightMiddle1":[0,0,0],"RightRing1":[0,0,0],"RightPinky1":[0,0,0],"RightThumb1":[0,0,40]}},{"t":0.25,"pose":{"RightPinky1":[80,0,0],"RightPinky2":[80,0,0],"RightPinky3":[70,0,0]}},{"t":0.5,"pose":{"RightRing1":[80,0,0],"RightRing2":[80,0,0],"RightRing3":[70,0,0]}},{"t":0.75,"pose":{"RightMiddle1":[80,0,0],"RightMiddle2":[80,0,0],"RightMiddle3":[70,0,0]}},{"t":1,"pose":{"RightIndex1":[80,0,0],"RightIndex2":[80,0,0],"RightIndex3":[70,0,0],"RightThumb1":[55,0,40],"RightThumb2":[45,0,0]}}]}}
