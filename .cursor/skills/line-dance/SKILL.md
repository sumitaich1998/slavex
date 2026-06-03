---
name: line-dance
description: Performs a country line dance, grapevining to the side with a clap and a knee-up quarter turn. Use when the command mentions line dance, country dance, boot scootin, or do a line dance.
category: dance
disable-model-invocation: true
subskills: [move-leg, move-arm, turn-and-face]
---
# line-dance

A repeating line-dance phrase: grapevine to the side, clap, then a knee-up with a quarter turn to face a new wall. Loop (each loop turns 90°).

## How
- Grapevine: step sideways (`root.x`), legs alternating (`*UpLeg` X ~10–20).
- Clap: hands meet in front (`*UpperArm:[30,0,±60]`, forearms folded in).
- Turn: knee up (`RightUpLeg:[40,0,0]`,`RightLeg:[50,0,0]`), `root.faceDeg:90`. Loop.

## Example
- "do a line dance" -> `{"durationMs":2600,"say":"Yeehaw!","sequence":{"loop":true,"frames":[{"t":0,"pose":{"LeftUpLeg":[20,0,150],"RightUpLeg":[10,0,180],"LeftUpperArm":[0,0,70],"RightUpperArm":[0,0,-70]},"root":{"x":-0.4}},{"t":0.5,"pose":{"RightUpLeg":[20,0,180],"LeftUpLeg":[10,0,180],"LeftUpperArm":[30,0,60],"RightUpperArm":[30,0,-60],"LeftForearm":[0,0,-100],"RightForearm":[0,0,100]},"root":{"x":-0.8}},{"t":1,"pose":{"RightUpLeg":[40,0,0],"RightLeg":[50,0,0],"LeftUpperArm":[0,0,90],"RightUpperArm":[0,0,-90]},"root":{"x":-0.8,"faceDeg":90}}]}}`
