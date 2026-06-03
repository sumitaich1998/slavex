---
name: surf-stance
description: Mimes riding a wave in a low surf stance, knees bent and arms out, shifting weight side to side. Use when the command mentions surf, surfing, hang ten, ride a wave, or surfer stance.
category: sport
disable-model-invocation: true
subskills: [move-leg, move-torso, balance-and-posture]
---
# surf-stance

Crouch low in a wide sideways stance with the arms out for balance, then rock the weight and torso from side to side as if carving a wave. Loop.

## How
- Stance: feet wide (`LeftUpLeg:[40,0,150]`,`RightUpLeg:[30,0,-150]`,`*Leg:[~55,0,0]`), arms out (`*UpperArm:[0,0,0]`), `root.y:-0.2`.
- Carve: rock the torso `Spine:[10,20,10]` ↔ `[10,-20,-10]`. Loop.

## Example
- "surf a wave" -> `{"durationMs":2400,"say":"Cowabunga!","sequence":{"loop":true,"frames":[{"t":0,"pose":{"LeftUpLeg":[40,0,150],"LeftLeg":[60,0,0],"RightUpLeg":[30,0,-150],"RightLeg":[50,0,0],"LeftUpperArm":[0,0,0],"RightUpperArm":[0,0,0],"Spine":[10,20,10]},"root":{"y":-0.2}},{"t":0.5,"pose":{"Spine":[10,-20,-10],"Chest":[5,-10,-5]}},{"t":1,"pose":{"Spine":[10,20,10],"Chest":[5,10,5]}}]}}`
