---
name: cower
description: Flinches and cowers, curling forward with both arms thrown up to shield the face and the knees bent. Use when the command mentions cower, flinch, recoil, shield yourself, brace, or scared reaction.
category: emotive
disable-model-invocation: true
subskills: [move-torso, move-arm, bend-knees]
---
# Cower

A frightened flinch: curl the torso forward, throw both arms up to protect the
face, bend the knees, and turn the head away.

## How
- Curl: `Spine:[25,0,0]`,`Chest:[15,0,0]`; bend knees
  (`*UpLeg:[20,0,0]`,`*Leg:[40,0,0]`), `root.y:-0.15`.
- Arms up to shield: `LeftUpperArm:[100,0,30]`,`LeftForearm:[0,0,-130]`,
  `RightUpperArm:[100,0,-30]`,`RightForearm:[0,0,130]`.
- Head tucked/turned away: `Neck:[20,0,0]`,`Head:[15,0,30]`. `loop:false`.

## Example
- "cower in fear" -> `{"durationMs":1200,"say":"Aaah!","sequence":{"loop":false,"frames":[{"t":0,"pose":{"Spine":[0,0,0]}},{"t":0.5,"pose":{"Spine":[25,0,0],"Chest":[15,0,0],"LeftUpperArm":[100,0,30],"LeftForearm":[0,0,-130],"RightUpperArm":[100,0,-30],"RightForearm":[0,0,130],"LeftUpLeg":[20,0,0],"LeftLeg":[40,0,0],"RightUpLeg":[20,0,0],"RightLeg":[40,0,0],"Neck":[20,0,0],"Head":[15,0,30]},"root":{"y":-0.15}},{"t":1,"pose":{"Spine":[25,0,0],"LeftUpperArm":[100,0,30],"LeftForearm":[0,0,-130],"RightUpperArm":[100,0,-30],"RightForearm":[0,0,130]},"root":{"y":-0.15}}]}}`
