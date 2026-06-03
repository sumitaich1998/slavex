---
name: jump-up
description: Jumps straight up as high as possible in place via a sequence with a deep crouch, an explosive root.y rise, arms thrown overhead, and a soft landing. Use when a command mentions jump up, jump high, vertical jump, leap up, jump straight up, or reach for the sky with a jump.
category: locomotion
disable-model-invocation: true
subskills: [bend-knees, move-leg, move-arm]
---
# jump-up
A single maximum-height vertical jump, in place (no horizontal travel). Just a big `root.y` arc with a crouch-load and a soft landing.

## How
- Use a `sequence` with `loop:false`. Do NOT change `x`/`z`/`faceDeg` — only `root.y`.
- Beats: deep crouch (`root.y:-0.25`, knees bent, arms back), explode up (`root.y:~0.6`, legs extended to rest, arms overhead `LeftUpperArm:[0,0,-90]`/`RightUpperArm:[0,0,90]`), land soft (`root.y:0`, knees flex briefly then rest, arms back to rest).
- `durationMs` ~900–1200.

## Example
- "jump as high as you can" -> `{"durationMs":1000,"say":"Whee!","sequence":{"loop":false,"frames":[{"t":0,"pose":{"LeftUpLeg":[55,0,0],"LeftLeg":[80,0,0],"RightUpLeg":[55,0,0],"RightLeg":[80,0,0]},"root":{"y":-0.25}},{"t":0.4,"pose":{"LeftUpLeg":[0,0,180],"LeftLeg":[0,0,0],"RightUpLeg":[0,0,180],"RightLeg":[0,0,0],"LeftUpperArm":[0,0,-90],"RightUpperArm":[0,0,90]},"root":{"y":0.6}},{"t":1,"pose":{"LeftUpLeg":[0,0,180],"LeftLeg":[0,0,0],"RightUpLeg":[0,0,180],"RightLeg":[0,0,0],"LeftUpperArm":[0,0,90],"RightUpperArm":[0,0,-90]},"root":{"y":0}}]}}`
