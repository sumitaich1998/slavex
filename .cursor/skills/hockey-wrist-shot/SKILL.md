---
name: hockey-wrist-shot
description: Mimes a quick ice hockey wrist shot, a compact low sweep and flick with both hands and a torso turn. Use when the command mentions hockey wrist shot, wrister, or snap shot.
category: sport
disable-model-invocation: true
subskills: [move-arm, move-torso, balance-and-posture]
---
# hockey-wrist-shot

A quicker, lower-effort shot than the slapshot: no big backswing, just a compact sweep and a wrist flick with a torso rotation. A short `sequence`.

## How
- Ready low: hands on stick to the side (`LeftUpperArm:[80,0,20]`,`RightUpperArm:[60,0,-40]`, elbows set), torso turned (`Spine:[10,20,0]`), `root.y:-0.1`.
- Sweep & flick through (`*UpperArm:[~95,0,0]`), torso unwinds (`Spine:[10,-20,0]`).

## Example
- "take a wrist shot" -> `{"durationMs":1200,"say":"Wrist shot!","sequence":{"loop":false,"frames":[{"t":0,"pose":{"LeftUpperArm":[80,0,20],"RightUpperArm":[60,0,-40],"LeftForearm":[0,0,-40],"RightForearm":[0,0,40],"Spine":[10,20,0]},"root":{"y":-0.1}},{"t":1,"pose":{"LeftUpperArm":[100,0,0],"RightUpperArm":[90,0,0],"Spine":[10,-20,0],"Chest":[5,-10,0]}}]}}`
