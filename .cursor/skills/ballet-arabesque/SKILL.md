---
name: ballet-arabesque
description: Holds a stylized ballet arabesque, balancing on one leg with the other extended behind and the arms posed gracefully. Use when the command mentions ballet, arabesque, pirouette pose, ballerina, or balance on one leg gracefully.
category: dance
disable-model-invocation: true
subskills: [move-leg, move-arm, shift-weight, balance-and-posture]
---
# Ballet Arabesque

A graceful arabesque: stand tall on the left leg, extend the right leg straight
back and up, lean the torso slightly forward, and pose the arms long.

## How
- Support: `LeftUpLeg:[0,0,180]`,`LeftLeg:[0,0,0]` (standing leg).
- Lifted leg back: `RightUpLeg:[-40,0,0]` (hip extended), `RightLeg:[0,0,0]`,
  pointed toe `RightFoot:[60,0,0]`.
- Torso forward to counterbalance: `Spine:[15,0,0]`,`Chest:[10,0,0]`.
- Arms: one forward-up (`LeftUpperArm:[90,0,-20]`), one up-and-back
  (`RightUpperArm:[-30,0,90]`); lift the gaze (`Neck/Head:[-8,0,0]`). Held `pose`.

## Example
- "do an arabesque" -> `{"durationMs":1800,"say":"And... hold.","pose":{"RightUpLeg":[-40,0,0],"RightLeg":[0,0,0],"RightFoot":[60,0,0],"LeftUpLeg":[0,0,180],"LeftLeg":[0,0,0],"Spine":[15,0,0],"Chest":[10,0,0],"LeftUpperArm":[90,0,-20],"RightUpperArm":[-30,0,90],"Neck":[-10,0,0],"Head":[-8,0,0]}}`
