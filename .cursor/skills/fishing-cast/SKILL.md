---
name: fishing-cast
description: Mimes casting a fishing rod, flicking it back over the shoulder then forward, then settling to reel. Use when the command mentions fishing, cast a line, cast the rod, or reel in.
category: sport
disable-model-invocation: true
subskills: [move-arm, move-torso, bend-elbow]
---
# Fishing Cast

A two-handed cast: bring the rod back over the shoulder, flick it forward, then
settle low to reel.

## How
- Back: `RightUpperArm:[-30,0,0]`,`RightForearm:[0,0,120]` (rod up behind), left
  hand on the reel (`LeftUpperArm:[20,0,-20]`,`LeftForearm:[0,0,-80]`).
- Cast: `RightUpperArm:[100,0,0]`,`RightForearm:[0,0,20]`, slight bow
  `Spine:[15,0,0]`.
- Settle to reel: `RightUpperArm:[80,0,0]`,`RightForearm:[0,0,40]`. `loop:false`.

## Example
- "cast a fishing line" -> `{"durationMs":1600,"say":"Cast!","sequence":{"loop":false,"frames":[{"t":0,"pose":{"RightUpperArm":[-30,0,0],"RightForearm":[0,0,120],"LeftUpperArm":[20,0,-20],"LeftForearm":[0,0,-80]}},{"t":0.5,"pose":{"RightUpperArm":[100,0,0],"RightForearm":[0,0,20],"Spine":[15,0,0]}},{"t":1,"pose":{"RightUpperArm":[80,0,0],"RightForearm":[0,0,40],"Spine":[5,0,0]}}]}}`
