---
name: knead-dough
description: Mimes kneading dough, pressing down with both palms on a surface and pushing forward, on a loop. Use when the command mentions knead, knead dough, work the dough, or make bread.
category: action
disable-model-invocation: true
subskills: [move-arm, move-torso]
---

# Knead Dough

Press both hands down onto dough and push forward, rocking from the torso. Loops.

## How
- Hands down/forward: LeftUpperArm:[75,0,20], LeftForearm:[0,0,-50], RightUpperArm:[75,0,-20], RightForearm:[0,0,50]; lean Spine:[18,0,0].
- Press: deepen the lean and straighten elbows, then ease. loop:true.

## Example
- "knead the dough" -> {"durationMs":2200,"say":"Working it.","sequence":{"loop":true,"frames":[{"t":0,"pose":{"Spine":[18,0,0],"LeftUpperArm":[75,0,20],"LeftForearm":[0,0,-50],"RightUpperArm":[75,0,-20],"RightForearm":[0,0,50]}},{"t":0.5,"pose":{"Spine":[26,0,0],"LeftForearm":[0,0,-30],"RightForearm":[0,0,30]}},{"t":1,"pose":{"Spine":[18,0,0],"LeftForearm":[0,0,-50],"RightForearm":[0,0,50]}}]}}
