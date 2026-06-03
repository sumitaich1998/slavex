---
name: surprised-jump
description: Startles with a quick jump, arms flying up and out and the body recoiling back. Use when the command mentions surprised, startled, jump scare, shocked, gasp, or whoa reaction.
category: emotive
disable-model-invocation: true
subskills: [bend-knees, move-leg, move-arm]
---
# Surprised Jump

A quick startle: pop up off the floor with the arms flying up and out and the torso
recoiling backward, then settle. Short and snappy.

## How
- Startle: arms up/out (`LeftUpperArm:[0,0,-60]`,`RightUpperArm:[0,0,60]`), lean
  back (`Spine:[-10,0,0]`, `Neck/Head:[-10,0,0]`), small jump `root.y:0.2`.
- Settle back to rest, `root.y:0`. Quick `durationMs` (~800). `loop:false`.

## Example
- "act surprised" -> `{"durationMs":800,"say":"Whoa!","sequence":{"loop":false,"frames":[{"t":0,"pose":{"LeftUpperArm":[0,0,90],"RightUpperArm":[0,0,-90]},"root":{"y":0}},{"t":0.4,"pose":{"LeftUpperArm":[0,0,-60],"RightUpperArm":[0,0,60],"Spine":[-10,0,0],"Neck":[-10,0,0],"Head":[-10,0,0]},"root":{"y":0.2}},{"t":1,"pose":{"LeftUpperArm":[0,0,90],"RightUpperArm":[0,0,-90],"Spine":[0,0,0]},"root":{"y":0}}]}}`
