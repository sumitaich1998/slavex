---
name: disco-point
description: Does the Saturday Night Fever disco point, jabbing one arm up to the sky then down across to the opposite hip, on a loop. Use when the command mentions disco, disco point, stayin alive, or point to the sky dance.
category: dance
disable-model-invocation: true
subskills: [move-arm, move-hand-and-fingers, move-torso]
---
# Disco Point

The classic disco move: stab the right arm up on a diagonal, then sweep it down
across to the opposite hip, repeating. Loops.

## How
- Up: `RightUpperArm:[90,0,45]` (forward and up), arm straight; left hand on the
  hip; lean away `Spine:[0,-10,0]`.
- Down: `RightUpperArm:[40,0,-40]`,`RightForearm:[0,0,30]` (across to the left
  hip), `Spine:[0,10,0]`.
- `loop:true`. Pair with `move-hand-and-fingers` to extend the index for a real
  point.

## Example
- "do a disco point" -> `{"durationMs":2400,"say":"Stayin' alive!","sequence":{"loop":true,"frames":[{"t":0,"pose":{"RightUpperArm":[90,0,45],"RightForearm":[0,0,0],"LeftUpperArm":[30,0,40],"LeftForearm":[0,0,-100],"Spine":[0,-10,0]}},{"t":0.5,"pose":{"RightUpperArm":[40,0,-40],"RightForearm":[0,0,30],"Spine":[0,10,0]}},{"t":1,"pose":{"RightUpperArm":[90,0,45],"RightForearm":[0,0,0],"Spine":[0,-10,0]}}]}}`
