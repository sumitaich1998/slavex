---
name: get-dressed
description: Mimes getting dressed, pulling a shirt up over the head and tugging it down the body. Use when the command mentions get dressed, put on a shirt, pull on a shirt, or put your clothes on.
category: action
disable-model-invocation: true
subskills: [move-arm, move-head-and-neck]
---

# Get Dressed

Raise both arms to pull a shirt over the head, then tug it down the torso.

## How
- Arms up to pull over: LeftUpperArm:[0,0,-90], RightUpperArm:[0,0,90], forearms folded.
- Tug down: arms come down to the waist, head pops through. loop:false.

## Example
- "get dressed" -> {"durationMs":1800,"say":"One sec, getting dressed.","sequence":{"loop":false,"frames":[{"t":0,"pose":{"LeftUpperArm":[0,0,-70],"LeftForearm":[0,0,-120],"RightUpperArm":[0,0,70],"RightForearm":[0,0,120],"Neck":[8,0,0],"Head":[10,0,0]}},{"t":0.5,"pose":{"LeftUpperArm":[0,0,-100],"RightUpperArm":[0,0,100],"Neck":[-6,0,0],"Head":[-8,0,0]}},{"t":1,"pose":{"LeftUpperArm":[30,0,40],"LeftForearm":[0,0,-40],"RightUpperArm":[30,0,-40],"RightForearm":[0,0,40],"Neck":[0,0,0],"Head":[0,0,0]}}]}}
