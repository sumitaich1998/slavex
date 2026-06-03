---
name: wring-hands
description: Wrings the hands together nervously at the chest, on a loop. Use when the command mentions wring your hands, nervous, anxious, fretting, worried, or hand-wringing.
category: gesture
disable-model-invocation: true
subskills: [move-arm, rotate-wrist]
---

# Wring Hands

Clasp the hands at the chest and twist and rub them together anxiously.

## How
- Clasp at the chest: both forearms folded high, hands together + grip.
- Wring: counter-twist and slide the wrists. loop:true.

## Example
- "wring your hands nervously" -> {"durationMs":1800,"say":"Oh dear, oh dear.","sequence":{"loop":true,"frames":[{"t":0,"pose":{"LeftIndex1":[45,0,0],"LeftMiddle1":[45,0,0],"LeftRing1":[45,0,0],"LeftPinky1":[45,0,0],"LeftThumb1":[40,0,-40],"RightIndex1":[45,0,0],"RightMiddle1":[45,0,0],"RightRing1":[45,0,0],"RightPinky1":[45,0,0],"RightThumb1":[40,0,40],"LeftUpperArm":[45,0,28],"LeftForearm":[0,0,-115],"RightUpperArm":[45,0,-28],"RightForearm":[0,0,115],"LeftHand":[0,40,0],"RightHand":[0,-40,0]}},{"t":0.5,"pose":{"LeftHand":[0,-40,0],"RightHand":[0,40,0],"LeftForearm":[0,0,-125],"RightForearm":[0,0,125]}},{"t":1,"pose":{"LeftHand":[0,40,0],"RightHand":[0,-40,0],"LeftForearm":[0,0,-115],"RightForearm":[0,0,115]}}]}}
