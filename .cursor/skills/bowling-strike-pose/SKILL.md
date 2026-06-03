---
name: bowling-strike-pose
description: Celebrates a bowling strike with a big fist pump and a raised knee. Use when the command mentions bowling strike, strike celebration, or celebrate a strike. (For the actual roll use bowling-roll.)
category: sport
disable-model-invocation: true
subskills: [move-arm, move-leg, balance-and-posture]
---
# bowling-strike-pose

The post-strike celebration: a sharp downward fist pump building into a raised arm and a popped knee. A non-looping `sequence`.

## How
- Start: arm bent, ready (`RightUpperArm:[60,0,-40]`,`RightForearm:[0,0,100]`).
- Pump: fist down hard then up (`RightUpperArm:[0,0,80]`,`RightForearm:[0,0,140]`), other arm up (`LeftUpperArm:[0,0,90]`).
- Celebrate: raise a knee (`LeftUpLeg:[60,0,0]`,`LeftLeg:[80,0,0]`), `root.y:-0.1`.

## Example
- "celebrate a strike" -> `{"durationMs":1400,"say":"Striiike!","sequence":{"loop":false,"frames":[{"t":0,"pose":{"RightUpperArm":[60,0,-40],"RightForearm":[0,0,100]}},{"t":0.5,"pose":{"RightUpperArm":[0,0,80],"RightForearm":[0,0,140],"LeftUpperArm":[0,0,90],"Spine":[-5,0,0]}},{"t":1,"pose":{"RightUpperArm":[0,0,100],"RightForearm":[0,0,120],"LeftUpLeg":[60,0,0],"LeftLeg":[80,0,0]},"root":{"y":-0.1}}]}}`
