---
name: wall-sit
description: Holds a wall-sit, thighs horizontal and knees bent to 90 as if seated against an invisible wall, with arms out front. Use when the command mentions wall sit, wall squat, or hold a seated wall position.
category: exercise
disable-model-invocation: true
subskills: [bend-knees, move-leg, balance-and-posture]
---
# Wall Sit

An isometric hold: flex the hips and knees to 90° (thighs horizontal, shins
vertical) and drop the body as if sitting against a wall — but with no seat.

## How
- Legs to the seated shape: `*UpLeg:[90,0,0]`, `*Leg:[90,0,0]` (the `sit`
  calibration).
- Drop `root.y:-0.45` so it sits in mid-air against the "wall".
- Arms out front for the look (`*UpperArm:[90,0,0]`). Held `pose` with a longer
  `durationMs`. Keep the torso upright (leave `Spine` at rest).

## Example
- "hold a wall sit" -> `{"durationMs":1600,"say":"Feel the burn.","pose":{"LeftUpLeg":[90,0,0],"LeftLeg":[90,0,0],"RightUpLeg":[90,0,0],"RightLeg":[90,0,0],"LeftUpperArm":[90,0,0],"RightUpperArm":[90,0,0],"LeftForearm":[0,0,0],"RightForearm":[0,0,0]},"root":{"y":-0.45}}`
