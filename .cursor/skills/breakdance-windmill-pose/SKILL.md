---
name: breakdance-windmill-pose
description: Drops into a stylized breakdance windmill freeze, reclined on the upper back with the legs split wide in a V and a hand bracing. Use when the command mentions windmill, breakdance windmill, or floor spin pose. (For the upright b-boy freeze use breakdance-pose.)
category: dance
disable-model-invocation: true
subskills: [move-leg, move-arm, move-torso, balance-and-posture]
---
# breakdance-windmill-pose

The signature windmill moment frozen: reclined low on the upper back/shoulder, torso twisted, one hand bracing the floor, and the legs thrown wide into a big V. A held `pose` with a deep `root.y` drop.

## How
- Reclined & twisted: `Spine:[-30,20,0]`,`Chest:[-15,10,0]`, `root.y:-0.5`.
- Brace hand down, free arm out: `LeftUpperArm:[120,0,0]`, `RightUpperArm:[0,0,90]`.
- Legs split wide in a V: `LeftUpLeg:[120,0,120]`,`RightUpLeg:[120,0,-120]`,`*Leg:[20,0,0]`.

## Example
- "do a windmill freeze" -> `{"durationMs":1600,"say":"Windmill!","pose":{"Spine":[-30,20,0],"Chest":[-15,10,0],"LeftUpperArm":[120,0,0],"LeftForearm":[0,0,-20],"RightUpperArm":[0,0,90],"LeftUpLeg":[120,0,120],"LeftLeg":[20,0,0],"RightUpLeg":[120,0,-120],"RightLeg":[20,0,0]},"root":{"y":-0.5}}`
