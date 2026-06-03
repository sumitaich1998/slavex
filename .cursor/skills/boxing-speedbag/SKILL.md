---
name: boxing-speedbag
description: Mimes working a speed bag, both fists up making rapid small alternating circular punches. Use when the command mentions speed bag, speedbag, or hit the bag fast.
category: sport
disable-model-invocation: true
subskills: [move-arm]
---
# boxing-speedbag

Both fists held up at head height, rolling out tiny fast alternating punches as if drumming a speed bag. Loop with a short per-cycle `durationMs`.

## How
- Fists up at the bag: `LeftUpperArm:[110,0,10]`,`LeftForearm:[0,0,-120]`,`RightUpperArm:[100,0,-10]`,`RightForearm:[0,0,110]`.
- Alternate small rolls: swap which fist is forward each frame. Loop.

## Example
- "work the speed bag" -> `{"durationMs":2000,"say":"Rat-a-tat!","sequence":{"loop":true,"frames":[{"t":0,"pose":{"LeftUpperArm":[110,0,10],"LeftForearm":[0,0,-120],"RightUpperArm":[100,0,-10],"RightForearm":[0,0,110]}},{"t":0.5,"pose":{"LeftUpperArm":[100,0,10],"LeftForearm":[0,0,-110],"RightUpperArm":[110,0,-10],"RightForearm":[0,0,120]}},{"t":1,"pose":{"LeftUpperArm":[110,0,10],"LeftForearm":[0,0,-120],"RightUpperArm":[100,0,-10],"RightForearm":[0,0,110]}}]}}`
