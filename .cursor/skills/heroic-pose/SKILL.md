---
name: heroic-pose
description: Strikes a heroic superhero stance, hands on the hips with the chest puffed and chin lifted. Use when the command mentions heroic pose, superhero pose, power stance, or hero stance.
category: action
disable-model-invocation: true
subskills: [move-arm, move-torso, balance-and-posture]
---
# heroic-pose

The unmistakable superhero stance: feet planted wide, fists on the hips, chest thrust out and chin held high. A held `pose`.

## How
- Hands on hips: `LeftUpperArm:[0,0,40]`,`LeftForearm:[0,0,-120]`,`RightUpperArm:[0,0,-40]`,`RightForearm:[0,0,120]`.
- Chest out, chin up: `Spine:[-8,0,0]`,`Chest:[-5,0,0]`,`Head:[-8,0,0]`.
- Wide planted stance: `LeftUpLeg:[0,0,165]`,`RightUpLeg:[0,0,-165]`.

## Example
- "do a heroic pose" -> `{"durationMs":1600,"say":"Never fear!","pose":{"LeftUpperArm":[0,0,40],"LeftForearm":[0,0,-120],"RightUpperArm":[0,0,-40],"RightForearm":[0,0,120],"Spine":[-8,0,0],"Chest":[-5,0,0],"Head":[-8,0,0],"LeftUpLeg":[0,0,165],"RightUpLeg":[0,0,-165]}}`
