---
name: fan-self
description: Fans the face with a flat hand to cool down, on a loop. Use when the command mentions fan yourself, so hot, fan your face, cool down, or it is warm in here.
category: gesture
disable-model-invocation: true
subskills: [move-arm, rotate-wrist]
---

# Fan Self

Wave a flat hand quickly back and forth in front of the face to fan it.

## How
- Flat hand at the face: RightUpperArm:[70,0,-30], RightForearm:[0,0,110], fingers open.
- Fan: rock the wrist side to side fast. loop:true.

## Example
- "fan yourself" -> {"durationMs":1400,"say":"Phew, is it hot in here?","sequence":{"loop":true,"frames":[{"t":0,"pose":{"RightUpperArm":[70,0,-30],"RightForearm":[0,0,110],"RightHand":[0,0,25],"RightIndex1":[0,0,0],"RightMiddle1":[0,0,0],"RightRing1":[0,0,0],"RightPinky1":[0,0,0]}},{"t":0.5,"pose":{"RightHand":[0,0,-25]}},{"t":1,"pose":{"RightHand":[0,0,25]}}]}}
