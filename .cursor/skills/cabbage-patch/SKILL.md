---
name: cabbage-patch
description: Performs the cabbage patch dance, clasping the hands and circling the arms around in front while swaying. Use when the command mentions cabbage patch, the cabbage patch, or do the cabbage patch.
category: dance
disable-model-invocation: true
subskills: [move-arm, move-torso]
---
# cabbage-patch

Hands clasped together, trace big horizontal circles out in front of the body while the torso rotates side to side. Loop.

## How
- Hands clasped forward, circle phase A: `LeftUpperArm:[80,0,30]`,`RightUpperArm:[80,0,-30]`, forearms folded together, torso turned (`Spine:[0,15,0]`).
- Circle phase B: arms reach further (`*UpperArm:[100,0,±10]`), torso turns the other way (`Spine:[0,-15,0]`). Loop.

## Example
- "do the cabbage patch" -> `{"durationMs":2200,"say":"Cabbage patch!","sequence":{"loop":true,"frames":[{"t":0,"pose":{"LeftUpperArm":[80,0,30],"RightUpperArm":[80,0,-30],"LeftForearm":[0,0,-60],"RightForearm":[0,0,60],"Spine":[0,15,0]}},{"t":0.5,"pose":{"LeftUpperArm":[100,0,10],"RightUpperArm":[100,0,-10],"Spine":[0,-15,0]}},{"t":1,"pose":{"LeftUpperArm":[80,0,30],"RightUpperArm":[80,0,-30],"Spine":[0,15,0]}}]}}`
