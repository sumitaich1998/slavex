---
name: dry-hands
description: Mimes drying the hands, rubbing them together inside a towel low in front, on a loop. Use when the command mentions dry your hands, towel off, dry off, or wipe your hands dry.
category: action
disable-model-invocation: true
subskills: [move-arm, move-hand-and-fingers]
---

# Dry Hands

Hold both hands together low and rub them in a towel back and forth. Loops.

## How
- Hands together: LeftUpperArm:[58,0,28], LeftForearm:[0,0,-100], RightUpperArm:[58,0,-28], RightForearm:[0,0,100].
- Rub: counter-swing the forearms. loop:true.

## Example
- "dry your hands" -> {"durationMs":1800,"say":"All dry.","sequence":{"loop":true,"frames":[{"t":0,"pose":{"LeftUpperArm":[58,0,28],"LeftForearm":[0,0,-100],"RightUpperArm":[58,0,-28],"RightForearm":[0,0,100]}},{"t":0.5,"pose":{"LeftForearm":[0,0,-115],"RightForearm":[0,0,85]}},{"t":1,"pose":{"LeftForearm":[0,0,-100],"RightForearm":[0,0,100]}}]}}
