---
name: mic-drop
description: Holds out a mic then drops it, a triumphant mic drop. Use when the command mentions mic drop, drop the mic, nailed it, boom, or end of discussion.
category: gesture
disable-model-invocation: true
subskills: [move-arm, move-hand-and-fingers]
---

# Mic Drop

Extend an arm out holding a mic, then open the hand to drop it.

## How
- Mic out: RightUpperArm:[75,0,-20], RightForearm:[0,0,30] + grip.
- Drop: open the hand and let the arm fall. loop:false.

## Example
- "mic drop" -> {"durationMs":1200,"say":"Boom. Mic drop.","sequence":{"loop":false,"frames":[{"t":0,"pose":{"RightIndex1":[45,0,0],"RightMiddle1":[45,0,0],"RightRing1":[45,0,0],"RightPinky1":[45,0,0],"RightThumb1":[40,0,40],"RightUpperArm":[75,0,-20],"RightForearm":[0,0,30]}},{"t":0.5,"pose":{"RightIndex1":[0,0,0],"RightMiddle1":[0,0,0],"RightRing1":[0,0,0],"RightPinky1":[0,0,0],"RightThumb1":[0,0,40]}},{"t":1,"pose":{"RightUpperArm":[40,0,-25],"RightForearm":[0,0,10]}}]}}
