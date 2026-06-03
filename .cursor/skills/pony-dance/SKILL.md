---
name: pony-dance
description: Performs the 1960s pony dance, a gallop-in-place bounce with the fists pumping like holding reins. Use when the command mentions pony, the pony, or do the pony dance.
category: dance
disable-model-invocation: true
subskills: [move-leg, move-arm]
---
# pony-dance

A retro gallop in place: bounce from one leg to the other with a springy beat, fists pumping in front like holding reins. Loop.

## How
- Gallop: alternate a raised bent leg (`*UpLeg:[40,0,180]`,`*Leg:[60,0,0]`) with a small `root.y` hop.
- Fists pump in front (`*UpperArm:[60,0,±30]`, forearms folded). Loop.

## Example
- "do the pony" -> `{"durationMs":1800,"say":"Pony time!","sequence":{"loop":true,"frames":[{"t":0,"pose":{"LeftUpLeg":[40,0,180],"LeftLeg":[60,0,0],"LeftUpperArm":[60,0,30],"RightUpperArm":[60,0,-30],"LeftForearm":[0,0,-90],"RightForearm":[0,0,90]},"root":{"y":0.06}},{"t":0.5,"pose":{"LeftUpLeg":[0,0,180],"LeftLeg":[0,0,0],"RightUpLeg":[40,0,180],"RightLeg":[60,0,0]},"root":{"y":0}},{"t":1,"pose":{"LeftUpLeg":[40,0,180],"LeftLeg":[60,0,0],"RightUpLeg":[0,0,180],"RightLeg":[0,0,0]},"root":{"y":0.06}}]}}`
