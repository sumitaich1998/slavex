---
name: mashed-potato
description: Performs the mashed potato dance, swiveling the heels and knees in and out with swatting hands. Use when the command mentions mashed potato, the mashed potato, or do the mashed potato.
category: dance
disable-model-invocation: true
subskills: [move-leg, move-arm]
---
# mashed-potato

A twisty retro move: bring the knees together then swivel them apart, with the feet pivoting on the toes and the hands swatting down at the sides. Loop.

## How
- Knees apart (toes turned in): `LeftUpLeg:[10,0,160]`,`RightUpLeg:[10,0,-160]`, feet pivoted (`*Foot` Y `±20`), hands swat (`*UpperArm:[40,0,±60]`, forearms folded).
- Knees together (toes out): legs to `[10,0,180]`, feet pivot the other way. Loop.

## Example
- "do the mashed potato" -> `{"durationMs":2000,"say":"Mashed potato!","sequence":{"loop":true,"frames":[{"t":0,"pose":{"LeftUpLeg":[10,0,160],"RightUpLeg":[10,0,-160],"LeftFoot":[80,20,0],"RightFoot":[80,-20,0],"LeftUpperArm":[40,0,60],"RightUpperArm":[40,0,-60],"LeftForearm":[0,0,-60],"RightForearm":[0,0,60]},"root":{"y":0.03}},{"t":0.5,"pose":{"LeftUpLeg":[10,0,180],"RightUpLeg":[10,0,180],"LeftFoot":[80,-20,0],"RightFoot":[80,20,0]},"root":{"y":0}},{"t":1,"pose":{"LeftUpLeg":[10,0,160],"RightUpLeg":[10,0,-160],"LeftFoot":[80,20,0],"RightFoot":[80,-20,0]},"root":{"y":0.03}}]}}`
