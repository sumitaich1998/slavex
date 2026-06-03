---
name: come-at-me
description: Beckons aggressively with both hands, a taunting bring-it-on, on a loop. Use when the command mentions come at me, bring it on, lets go, you want some, or taunt with both hands.
category: gesture
disable-model-invocation: true
subskills: [move-arm, move-hand-and-fingers]
---

# Come At Me

Hold both hands up and curl all the fingers in fast, taunting bring it on.

## How
- Both hands up open: LeftUpperArm:[60,0,15], LeftForearm:[0,0,-90], RightUpperArm:[60,0,-15], RightForearm:[0,0,90].
- Beckon hard: curl all the fingers in and out together. loop:true.

## Example
- "come at me" -> {"durationMs":1400,"say":"Come on then!","sequence":{"loop":true,"frames":[{"t":0,"pose":{"LeftUpperArm":[60,0,15],"LeftForearm":[0,0,-90],"RightUpperArm":[60,0,-15],"RightForearm":[0,0,90],"LeftIndex1":[0,0,0],"RightIndex1":[0,0,0],"LeftMiddle1":[0,0,0],"RightMiddle1":[0,0,0]}},{"t":0.5,"pose":{"LeftIndex1":[60,0,0],"LeftIndex2":[50,0,0],"LeftIndex3":[40,0,0],"LeftMiddle1":[60,0,0],"LeftMiddle2":[50,0,0],"LeftMiddle3":[40,0,0],"LeftRing1":[60,0,0],"LeftRing2":[50,0,0],"LeftRing3":[40,0,0],"LeftPinky1":[60,0,0],"LeftPinky2":[50,0,0],"LeftPinky3":[40,0,0],"RightIndex1":[60,0,0],"RightIndex2":[50,0,0],"RightIndex3":[40,0,0],"RightMiddle1":[60,0,0],"RightMiddle2":[50,0,0],"RightMiddle3":[40,0,0],"RightRing1":[60,0,0],"RightRing2":[50,0,0],"RightRing3":[40,0,0],"RightPinky1":[60,0,0],"RightPinky2":[50,0,0],"RightPinky3":[40,0,0]}},{"t":1,"pose":{"LeftIndex1":[0,0,0],"RightIndex1":[0,0,0],"LeftMiddle1":[0,0,0],"RightMiddle1":[0,0,0],"LeftRing1":[0,0,0],"RightRing1":[0,0,0],"LeftPinky1":[0,0,0],"RightPinky1":[0,0,0]}}]}}
