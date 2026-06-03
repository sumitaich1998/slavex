---
name: flex-most-muscular
description: Hits the bodybuilder most-muscular crab pose, hunching forward with both fists drawn together in front. Use when the command mentions most muscular, crab pose, or bodybuilder crab.
category: action
disable-model-invocation: true
subskills: [move-arm, move-torso, balance-and-posture]
---
# flex-most-muscular

The "most muscular" crab: hunch the shoulders forward, draw both fists together low in front, and squeeze everything tight with the traps up. A held `pose`.

## How
- Both arms forward and drawn in: `LeftUpperArm:[100,0,20]`,`LeftForearm:[0,0,-110]`,`RightUpperArm:[100,0,-20]`,`RightForearm:[0,0,110]`.
- Hunch with traps up: `Spine:[20,0,0]`,`Chest:[10,0,0]`,`Neck:[-10,0,0]`,`Head:[-15,0,0]`.
- Slightly wide stance: `LeftUpLeg:[10,0,160]`,`RightUpLeg:[10,0,-160]`, `root.y:-0.05`.

## Example
- "hit a most muscular" -> `{"durationMs":1600,"say":"Most muscular!","pose":{"LeftUpperArm":[100,0,20],"LeftForearm":[0,0,-110],"RightUpperArm":[100,0,-20],"RightForearm":[0,0,110],"Spine":[20,0,0],"Chest":[10,0,0],"Neck":[-10,0,0],"Head":[-15,0,0],"LeftUpLeg":[10,0,160],"RightUpLeg":[10,0,-160]},"root":{"y":-0.05}}`
