---
name: nunchuck-swing
description: Mimes a martial-arts nunchaku flourish, swinging the arm around the body and switching sides with a flashy finish. Use when the command mentions nunchucks, nunchaku, nunchuck, or num-chucks.
category: sport
disable-model-invocation: true
subskills: [move-arm, move-torso]
---
# nunchuck-swing

A showy nunchaku routine: whip the arm around overhead and behind, swing it across the body with a torso twist, then snap into a tucked finishing pose. A non-looping `sequence`.

## How
- Start across the body (`RightUpperArm:[0,0,-30]`,`RightForearm:[0,0,130]`).
- Overhead whip (`RightUpperArm:[0,0,90]`,`RightForearm:[0,0,140]`), torso twist (`Spine:[0,-15,0]`).
- Across and down (`RightUpperArm:[120,0,0]`), other hand up (`LeftUpperArm:[0,0,60]`).
- Finish tucked (`RightForearm:[0,0,140]`, `LeftUpperArm:[0,0,90]`).

## Example
- "swing nunchucks" -> `{"durationMs":2000,"say":"Hyah!","sequence":{"loop":false,"frames":[{"t":0,"pose":{"RightUpperArm":[0,0,-30],"RightForearm":[0,0,130]}},{"t":0.3,"pose":{"RightUpperArm":[0,0,90],"RightForearm":[0,0,140],"Spine":[0,-15,0]}},{"t":0.6,"pose":{"RightUpperArm":[120,0,0],"RightForearm":[0,0,30],"LeftUpperArm":[0,0,60],"Spine":[0,15,0]}},{"t":1,"pose":{"RightUpperArm":[20,0,30],"RightForearm":[0,0,140],"LeftUpperArm":[0,0,90],"Spine":[0,0,0]}}]}}`
