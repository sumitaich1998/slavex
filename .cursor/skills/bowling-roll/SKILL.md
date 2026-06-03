---
name: bowling-roll
description: Mimes a ten-pin bowling delivery, swinging the right arm back then forward low to release the ball with a small lunge. Use when the command mentions bowling, bowl, roll the ball, or ten-pin throw.
category: sport
disable-model-invocation: true
subskills: [move-arm, move-torso, bend-knees]
---
# Bowling Roll

An underarm bowling delivery: swing the right arm back, then forward and low past
the leg to release, sinking into a small lunge.

## How
- Backswing: `RightUpperArm:[-40,0,0]`,`RightForearm:[0,0,30]`, slight bow
  `Spine:[15,0,0]`.
- Release low: `RightUpperArm:[60,0,0]`,`RightForearm:[0,0,0]`, deepen the bow
  `Spine:[25,0,0]`, slide forward (`LeftUpLeg:[30,0,0]`,`LeftLeg:[40,0,0]`),
  `root.y:-0.12`.
- Follow up: `RightUpperArm:[90,0,0]`. `loop:false`.

## Example
- "bowl the ball" -> `{"durationMs":1600,"say":"Strike!","sequence":{"loop":false,"frames":[{"t":0,"pose":{"RightUpperArm":[-40,0,0],"RightForearm":[0,0,30],"Spine":[15,0,0]}},{"t":0.5,"pose":{"RightUpperArm":[60,0,0],"RightForearm":[0,0,0],"Spine":[25,0,0],"LeftUpLeg":[30,0,0],"LeftLeg":[40,0,0]},"root":{"y":-0.12}},{"t":1,"pose":{"RightUpperArm":[90,0,0],"Spine":[20,0,0]}}]}}`
