---
name: chef-kiss
description: Does a chef kiss, pinching the fingertips to the lips then flinging them open. Use when the command mentions chef kiss, perfect, magnifique, delicious, mwah, or just right.
category: gesture
disable-model-invocation: true
subskills: [move-arm, move-hand-and-fingers]
---

# Chef Kiss

Bunch the fingertips, kiss them at the lips, then fling the hand open with a flourish.

## How
- Pinch to the lips: RightUpperArm:[50,0,-15], RightForearm:[0,0,140], fingertips bunched.
- Fling open: drop the forearm and spread the fingers wide. loop:false.

## Example
- "chef kiss" -> {"durationMs":1400,"say":"Mwah! Perfecto.","sequence":{"loop":false,"frames":[{"t":0,"pose":{"RightUpperArm":[50,0,-15],"RightForearm":[0,0,140],"RightThumb1":[40,0,40],"RightIndex1":[50,0,0],"RightMiddle1":[50,0,0],"RightRing1":[50,0,0],"RightPinky1":[50,0,0]}},{"t":1,"pose":{"RightUpperArm":[70,0,-25],"RightForearm":[0,0,60],"RightThumb1":[0,0,40],"RightIndex1":[0,0,-12],"RightMiddle1":[0,0,0],"RightRing1":[0,0,0],"RightPinky1":[0,0,12]}}]}}
