---
name: grate-cheese
description: Mimes grating cheese, rubbing a block up and down a grater held steady, on a loop. Use when the command mentions grate cheese, grate, use a grater, or shred cheese.
category: action
disable-model-invocation: true
subskills: [move-arm, move-torso]
---

# Grate Cheese

Hold a grater steady with one hand and rub a block up and down it. Loops.

## How
- Grater hand steady low: LeftUpperArm:[60,0,25], LeftForearm:[0,0,-70].
- Right rubs up/down: RightForearm between 100 and 50, slight lean. loop:true.

## Example
- "grate the cheese" -> {"durationMs":2000,"say":"Extra cheese.","sequence":{"loop":true,"frames":[{"t":0,"pose":{"Spine":[12,0,0],"LeftUpperArm":[60,0,25],"LeftForearm":[0,0,-70],"RightUpperArm":[70,0,-20],"RightForearm":[0,0,100]}},{"t":0.5,"pose":{"RightForearm":[0,0,55]}},{"t":1,"pose":{"RightForearm":[0,0,100]}}]}}
