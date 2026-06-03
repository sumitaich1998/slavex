---
name: kick-line
description: Performs a chorus kick line, arms out to the sides with alternating high front kicks. Use when the command mentions kick line, rockettes, chorus line, or high kick line.
category: dance
disable-model-invocation: true
subskills: [move-leg, move-arm, balance-and-posture]
---
# kick-line

The Rockettes look: arms held out to the sides (as if linked with dancers), throwing alternating straight high kicks to the front with a small hop. Loop.

## How
- Arms out near horizontal: `LeftUpperArm:[0,0,20]`,`RightUpperArm:[0,0,-20]`.
- Kick right high and straight (`RightUpLeg:[110,0,0]`,`RightLeg:[0,0,0]`), small `root.y` hop; lower; then the left. Loop.

## Example
- "do a kick line" -> `{"durationMs":2000,"say":"Kick line!","sequence":{"loop":true,"frames":[{"t":0,"pose":{"LeftUpperArm":[0,0,20],"RightUpperArm":[0,0,-20],"LeftUpLeg":[0,0,180],"RightUpLeg":[0,0,180]}},{"t":0.5,"pose":{"RightUpLeg":[110,0,0],"RightLeg":[0,0,0]},"root":{"y":0.03}},{"t":1,"pose":{"RightUpLeg":[0,0,180],"LeftUpLeg":[110,0,0],"LeftLeg":[0,0,0]},"root":{"y":0.03}}]}}`
