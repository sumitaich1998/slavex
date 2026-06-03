---
name: take-a-bow
description: Takes a theatrical bow, sweeping one arm across the waist while bending forward, then holding the bow. Use when the command mentions take a bow, bow, curtsy, thank the audience, or bow to applause.
category: emotive
disable-model-invocation: true
subskills: [move-torso, move-arm]
---
# Take a Bow

A performer's bow: sweep an arm out, then bend deeply forward with one arm folded
across the waist and the other trailing back, and hold.

## How
- Set up: open the arms a touch (`LeftUpperArm:[0,0,30]`,`RightUpperArm:[0,0,-30]`).
- Bow: `Spine:[40,0,0]`,`Chest:[25,0,0]`, right arm across the waist
  (`RightUpperArm:[60,0,-20]`,`RightForearm:[0,0,100]`), left arm up/back
  (`LeftUpperArm:[-30,0,90]`), head following (`Neck:[15,0,0]`).
- Hold the bow. `loop:false`. (For a plain torso bow use `move-torso`.)

## Example
- "take a bow" -> `{"durationMs":1600,"say":"Thank you!","sequence":{"loop":false,"frames":[{"t":0,"pose":{"RightUpperArm":[0,0,-30],"LeftUpperArm":[0,0,30]}},{"t":0.5,"pose":{"Spine":[40,0,0],"Chest":[25,0,0],"RightUpperArm":[60,0,-20],"RightForearm":[0,0,100],"LeftUpperArm":[-30,0,90],"Neck":[15,0,0],"Head":[10,0,0]}},{"t":1,"pose":{"Spine":[40,0,0],"Chest":[25,0,0]}}]}}`
