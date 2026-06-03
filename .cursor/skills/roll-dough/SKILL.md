---
name: roll-dough
description: Mimes rolling dough flat, pushing a rolling pin forward and back with both hands, on a loop. Use when the command mentions roll the dough, rolling pin, roll it out, or flatten the dough.
category: action
disable-model-invocation: true
subskills: [move-arm, move-torso]
---

# Roll Dough

Grip a rolling pin with both hands and push it forward and back, leaning in. Loops.

## How
- Grip: both UpperArm:[78,0,±18], forearms slightly bent.
- Roll: lean forward (Spine X) and extend, then pull back. loop:true.

## Example
- "roll out the dough" -> {"durationMs":2200,"say":"Rolling it out.","sequence":{"loop":true,"frames":[{"t":0,"pose":{"Spine":[12,0,0],"LeftUpperArm":[78,0,18],"LeftForearm":[0,0,-35],"RightUpperArm":[78,0,-18],"RightForearm":[0,0,35]}},{"t":0.5,"pose":{"Spine":[22,0,0],"LeftForearm":[0,0,-12],"RightForearm":[0,0,12]}},{"t":1,"pose":{"Spine":[12,0,0],"LeftForearm":[0,0,-35],"RightForearm":[0,0,35]}}]}}
