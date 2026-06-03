---
name: measure-with-hands
description: Holds both hands apart to show the size of something, this big. Use when the command mentions this big, show the size, how big, measure with your hands, or it was this long.
category: gesture
disable-model-invocation: true
subskills: [move-arm]
---

# Measure With Hands

Hold both flat hands out in front a set distance apart to indicate a size.

## How
- Hands out, palms facing: LeftUpperArm:[80,0,8], LeftForearm:[0,0,-25], RightUpperArm:[80,0,-8], RightForearm:[0,0,25].
- Small in/out adjust to settle the size. loop:false.

## Example
- "it was this big" -> {"durationMs":1300,"say":"It was THIS big!","sequence":{"loop":false,"frames":[{"t":0,"pose":{"LeftUpperArm":[80,0,8],"LeftForearm":[0,0,-25],"RightUpperArm":[80,0,-8],"RightForearm":[0,0,25]}},{"t":0.5,"pose":{"LeftForearm":[0,0,-40],"RightForearm":[0,0,40]}},{"t":1,"pose":{"LeftForearm":[0,0,-25],"RightForearm":[0,0,25]}}]}}
