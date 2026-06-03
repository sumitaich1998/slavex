---
name: breakdance-pose
description: Drops into a stylized breakdance freeze, low and twisted with one hand to the floor and the legs tucked. Use when the command mentions breakdance, break dance, freeze, b-boy pose, or floor freeze.
category: dance
disable-model-invocation: true
subskills: [move-arm, move-leg, move-torso, balance-and-posture]
---
# Breakdance Pose

A held b-boy freeze: sink low and twisted, plant one hand toward the floor, throw
the other arm up, and tuck the legs.

## How
- Drop and twist: `Spine:[20,30,0]`,`Chest:[10,15,0]`, `root.y:-0.4`.
- Support hand down: `LeftUpperArm:[120,0,0]` (toward floor); free arm up
  `RightUpperArm:[0,0,90]`.
- Legs tucked: `RightUpLeg:[90,0,0]`,`RightLeg:[120,0,0]`,
  `LeftUpLeg:[40,0,0]`,`LeftLeg:[60,0,0]`; head turned `Head:[0,30,0]`.
- A held `pose` — the freeze is the whole point.

## Example
- "do a breakdance freeze" -> `{"durationMs":1500,"say":"Freeze!","pose":{"Spine":[20,30,0],"Chest":[10,15,0],"LeftUpperArm":[120,0,0],"LeftForearm":[0,0,0],"RightUpperArm":[0,0,90],"RightForearm":[0,0,30],"RightUpLeg":[90,0,0],"RightLeg":[120,0,0],"LeftUpLeg":[40,0,0],"LeftLeg":[60,0,0],"Head":[0,30,0]},"root":{"y":-0.4}}`
