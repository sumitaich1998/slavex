---
name: krump-pose
description: Strikes an aggressive, expressive krump power pose, wide and grounded with the chest puffed and arms flexed out. Use when the command mentions krump, krumping, or hype power pose.
category: dance
disable-model-invocation: true
subskills: [move-arm, move-leg, move-torso, balance-and-posture]
---
# krump-pose

A big, grounded hype pose: wide bent stance, chest thrust out, and both arms flexed powerfully out to the sides — held with attitude. A static `pose`.

## How
- Wide bent stance: `LeftUpLeg:[20,0,150]`,`RightUpLeg:[20,0,-150]`,`*Leg:[30,0,0]`, `root.y:-0.15`.
- Chest out: `Spine:[-10,0,0]`,`Chest:[-5,0,0]`, head cocked (`Head:[0,15,0]`).
- Arms flexed out: `*UpperArm:[30,0,±30]`, forearms folded hard (`LeftForearm:[0,0,-120]`,`RightForearm:[0,0,120]`).

## Example
- "hit a krump pose" -> `{"durationMs":1500,"say":"Krump!","pose":{"LeftUpLeg":[20,0,150],"RightUpLeg":[20,0,-150],"LeftLeg":[30,0,0],"RightLeg":[30,0,0],"Spine":[-10,0,0],"Chest":[-5,0,0],"LeftUpperArm":[30,0,30],"LeftForearm":[0,0,-120],"RightUpperArm":[30,0,-30],"RightForearm":[0,0,120],"Head":[0,15,0]},"root":{"y":-0.15}}`
