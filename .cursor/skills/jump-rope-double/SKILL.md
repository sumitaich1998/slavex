---
name: jump-rope-double
description: Mimes double-under rope skipping with higher hops and a faster double wrist spin per jump. Use when the command mentions double under, double-unders, double under jump rope, or fast rope skipping.
category: exercise
disable-model-invocation: true
subskills: [move-arm, move-leg, balance-and-posture]
---
# jump-rope-double

A double-under: jump noticeably higher than a normal skip so the rope passes twice — taller `root.y` hop and a quick forearm flick mid-air.

## How
- Hands low (`*UpperArm:[0,0,±80]`); forearms flick faster/wider at the apex (`LeftForearm:[0,0,-75]`,`RightForearm:[0,0,75]`).
- Bigger hop (`root.y` ~0.25) returning to 0; toes pointed in the air (`*Foot:[55,0,0]`).
- Loop; slightly shorter `durationMs` than a single skip.

## Example
- "do double unders" -> `{"durationMs":2000,"say":"Double-unders!","sequence":{"loop":true,"frames":[{"t":0,"pose":{"LeftUpperArm":[0,0,80],"RightUpperArm":[0,0,-80],"LeftForearm":[0,0,-50],"RightForearm":[0,0,50],"LeftFoot":[90,0,0],"RightFoot":[90,0,0]},"root":{"y":0}},{"t":0.5,"pose":{"LeftForearm":[0,0,-75],"RightForearm":[0,0,75],"LeftFoot":[55,0,0],"RightFoot":[55,0,0]},"root":{"y":0.25}},{"t":1,"pose":{"LeftForearm":[0,0,-50],"RightForearm":[0,0,50],"LeftFoot":[90,0,0],"RightFoot":[90,0,0]},"root":{"y":0}}]}}`
