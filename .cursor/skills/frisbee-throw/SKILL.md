---
name: frisbee-throw
description: Mimes a backhand frisbee throw, winding the right arm across the chest then flicking it out sideways with a torso twist. Use when the command mentions frisbee, throw a frisbee, disc throw, or flick a disc.
category: sport
disable-model-invocation: true
subskills: [move-arm, move-torso]
---
# Frisbee Throw

A sidearm/backhand disc flick: wind the right arm across the front of the body,
then snap it out to the side as the torso untwists.

## How
- Wind across: `RightUpperArm:[60,0,40]`,`RightForearm:[0,0,120]` (across the
  chest), twist `Spine:[0,15,0]`,`Chest:[0,10,0]`.
- Flick out: `RightUpperArm:[30,0,-40]`,`RightForearm:[0,0,20]` (out to the right),
  untwist `Spine:[0,-15,0]`.
- Follow: `RightUpperArm:[10,0,-50]`. `loop:false`.

## Example
- "throw a frisbee" -> `{"durationMs":1100,"say":"Catch!","sequence":{"loop":false,"frames":[{"t":0,"pose":{"RightUpperArm":[60,0,40],"RightForearm":[0,0,120],"Spine":[0,15,0],"Chest":[0,10,0]}},{"t":0.5,"pose":{"RightUpperArm":[30,0,-40],"RightForearm":[0,0,20],"Spine":[0,-15,0],"Chest":[0,-10,0]}},{"t":1,"pose":{"RightUpperArm":[10,0,-50],"RightForearm":[0,0,10],"Spine":[0,-10,0]}}]}}`
