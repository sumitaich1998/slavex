---
name: adjust-collar
description: Tugs the collar with both hands and lifts the chin, straightening up. Use when the command mentions adjust your collar, straighten your collar, fix your shirt, or tug your collar.
category: gesture
disable-model-invocation: true
subskills: [move-arm, move-head-and-neck]
---

# Adjust the Collar

Bring both hands to the collar, give it a tug, and lift the chin smartly.

## How
- Hands to the collar: both forearms folded high to the neck + light grip.
- Tug and lift the chin (Head X negative). loop:false.

## Example
- "adjust your collar" -> {"durationMs":1300,"say":"Lookin sharp.","sequence":{"loop":false,"frames":[{"t":0,"pose":{"LeftIndex1":[45,0,0],"LeftMiddle1":[45,0,0],"LeftRing1":[45,0,0],"LeftPinky1":[45,0,0],"LeftThumb1":[40,0,-40],"RightIndex1":[45,0,0],"RightMiddle1":[45,0,0],"RightRing1":[45,0,0],"RightPinky1":[45,0,0],"RightThumb1":[40,0,40],"LeftUpperArm":[50,0,22],"LeftForearm":[0,0,-135],"RightUpperArm":[50,0,-22],"RightForearm":[0,0,135]}},{"t":0.5,"pose":{"LeftForearm":[0,0,-145],"RightForearm":[0,0,145],"Neck":[-8,0,0],"Head":[-6,0,0]}},{"t":1,"pose":{"LeftUpperArm":[0,0,90],"RightUpperArm":[0,0,-90],"LeftForearm":[0,0,0],"RightForearm":[0,0,0],"Neck":[0,0,0],"Head":[0,0,0]}}]}}
