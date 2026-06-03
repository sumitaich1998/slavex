---
name: can-can-kick
description: Performs the can-can, hands on the hips with big alternating high kicks. Use when the command mentions can can, can-can, or high kick dance.
category: dance
disable-model-invocation: true
subskills: [move-leg, move-arm, balance-and-posture]
---
# can-can-kick

Hands on the hips (or skirt), then throw big alternating high kicks with a little lean back for balance. Loop.

## How
- Hands on hips: `LeftUpperArm:[0,0,40]`,`LeftForearm:[0,0,-110]`,`RightUpperArm:[0,0,-40]`,`RightForearm:[0,0,110]`.
- Kick high (right): `RightUpLeg:[120,0,0]`,`RightLeg:[10,0,0]`, slight lean back (`Spine:[-10,0,0]`), small `root.y` hop; lower; then the left. Loop.

## Example
- "do the can-can" -> `{"durationMs":2000,"say":"Ooh la la!","sequence":{"loop":true,"frames":[{"t":0,"pose":{"LeftUpperArm":[0,0,40],"LeftForearm":[0,0,-110],"RightUpperArm":[0,0,-40],"RightForearm":[0,0,110]}},{"t":0.5,"pose":{"RightUpLeg":[120,0,0],"RightLeg":[10,0,0],"Spine":[-10,0,0]},"root":{"y":0.05}},{"t":1,"pose":{"RightUpLeg":[0,0,180],"RightLeg":[0,0,0],"Spine":[0,0,0]},"root":{"y":0}}]}}`
