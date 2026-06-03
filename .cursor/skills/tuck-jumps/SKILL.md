---
name: tuck-jumps
description: Performs tuck jumps, springing up and pulling both knees toward the chest in mid-air before landing. Use when the command mentions tuck jump, tuck jumps, or knees-to-chest jumps.
category: exercise
disable-model-invocation: true
subskills: [bend-knees, move-leg, balance-and-posture]
---
# tuck-jumps

Explode straight up and snap both knees up toward the chest at the apex, then land soft. Loop with a clear `root.y` arc that returns to 0.

## How
- Load: `*UpLeg:[40,0,0]`,`*Leg:[60,0,0]`, `root.y:-0.25`.
- Apex tuck: knees high (`*UpLeg:[110,0,0]`,`*Leg:[120,0,0]`), arms reach down to meet knees (`*UpperArm:[100,0,0]`), `root.y:0.35`.
- Land at rest, `root.y:0`. Loop.

## Example
- "do tuck jumps" -> `{"durationMs":1600,"say":"Knees up!","sequence":{"loop":true,"frames":[{"t":0,"pose":{"LeftUpLeg":[40,0,0],"LeftLeg":[60,0,0],"RightUpLeg":[40,0,0],"RightLeg":[60,0,0]},"root":{"y":-0.25}},{"t":0.5,"pose":{"LeftUpLeg":[110,0,0],"LeftLeg":[120,0,0],"RightUpLeg":[110,0,0],"RightLeg":[120,0,0],"LeftUpperArm":[100,0,0],"RightUpperArm":[100,0,0]},"root":{"y":0.35}},{"t":1,"pose":{"LeftUpLeg":[0,0,180],"RightUpLeg":[0,0,180],"LeftLeg":[0,0,0],"RightLeg":[0,0,0]},"root":{"y":0}}]}}`
