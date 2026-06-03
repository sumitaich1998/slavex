---
name: mouse-click
description: Mimes using a mouse, resting a hand forward on a desk and clicking the index finger while nudging it around, on a loop. Use when the command mentions click the mouse, use the mouse, move the cursor, or point and click.
category: action
disable-model-invocation: true
subskills: [move-arm, move-hand-and-fingers]
---

# Use a Mouse

Rest a hand on a mouse at the desk and click the index finger, nudging it about. Loops.

## How
- Hand on the mouse: RightUpperArm:[62,0,-22], RightForearm:[0,0,70], fingers lightly down.
- Click: tap the index; small forearm nudges. loop:true.

## Example
- "click the mouse" -> {"durationMs":1600,"say":"Click.","sequence":{"loop":true,"frames":[{"t":0,"pose":{"RightUpperArm":[62,0,-22],"RightForearm":[0,0,70],"RightIndex1":[25,0,0],"RightMiddle1":[25,0,0]}},{"t":0.5,"pose":{"RightIndex1":[55,0,0],"RightForearm":[0,0,66]}},{"t":1,"pose":{"RightIndex1":[25,0,0],"RightForearm":[0,0,70]}}]}}
