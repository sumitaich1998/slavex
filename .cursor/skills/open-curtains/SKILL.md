---
name: open-curtains
description: Mimes opening the curtains, gripping both and sweeping the arms apart to part them. Use when the command mentions open the curtains, draw the curtains, part the drapes, or pull back the curtains.
category: action
disable-model-invocation: true
subskills: [move-arm]
---

# Open the Curtains

Grip a curtain in each hand at the middle and sweep both arms wide apart.

## How
- Grip center: LeftUpperArm:[70,0,-10], LeftForearm:[0,0,-40], RightUpperArm:[70,0,10], RightForearm:[0,0,40].
- Part: swing both arms out wide. loop:false.

## Example
- "open the curtains" -> {"durationMs":1400,"say":"Good morning!","sequence":{"loop":false,"frames":[{"t":0,"pose":{"LeftIndex1":[45,0,0],"LeftMiddle1":[45,0,0],"LeftRing1":[45,0,0],"LeftPinky1":[45,0,0],"LeftThumb1":[40,0,-40],"RightIndex1":[45,0,0],"RightMiddle1":[45,0,0],"RightRing1":[45,0,0],"RightPinky1":[45,0,0],"RightThumb1":[40,0,40],"LeftUpperArm":[70,0,-10],"LeftForearm":[0,0,-40],"RightUpperArm":[70,0,10],"RightForearm":[0,0,40]}},{"t":1,"pose":{"LeftUpperArm":[70,0,40],"LeftForearm":[0,0,-10],"RightUpperArm":[70,0,-40],"RightForearm":[0,0,10]}}]}}
