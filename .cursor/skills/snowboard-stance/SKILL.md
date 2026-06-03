---
name: snowboard-stance
description: Mimes riding a snowboard, crouched sideways with the arms out and the torso twisting to carve turns. Use when the command mentions snowboard, snowboarding, shred, or carve on a board.
category: sport
disable-model-invocation: true
subskills: [move-leg, move-torso, balance-and-posture]
---
# snowboard-stance

Ride sideways in a low athletic crouch with the arms out, twisting the torso to lead each carve. Loop.

## How
- Stance: feet wide and bent (`LeftUpLeg:[40,0,160]`,`RightUpLeg:[40,0,-160]`,`*Leg:[55,0,0]`), arms out (`LeftUpperArm:[0,0,-30]`,`RightUpperArm:[0,0,30]`), `root.y:-0.2`.
- Carve: lead torso `Spine:[10,30,0]` ↔ `[10,-30,0]`. Loop.

## Example
- "ride a snowboard" -> `{"durationMs":2400,"say":"Shred it!","sequence":{"loop":true,"frames":[{"t":0,"pose":{"LeftUpLeg":[40,0,160],"LeftLeg":[55,0,0],"RightUpLeg":[40,0,-160],"RightLeg":[55,0,0],"LeftUpperArm":[0,0,-30],"RightUpperArm":[0,0,30],"Spine":[10,30,0]},"root":{"y":-0.2}},{"t":0.5,"pose":{"Spine":[10,-30,0],"Chest":[5,-15,0]}},{"t":1,"pose":{"Spine":[10,30,0],"Chest":[5,15,0]}}]}}`
