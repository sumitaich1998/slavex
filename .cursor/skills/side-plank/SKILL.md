---
name: side-plank
description: Holds a side plank, balanced on one arm on the side of the body with the top arm reaching to the ceiling. Use when the command mentions side plank, side hold, or lateral plank.
category: exercise
disable-model-invocation: true
subskills: [move-arm, move-torso, balance-and-posture]
---
# side-plank

Lie on one side, stack the body in a straight line, support on the bottom arm, and reach the top arm straight up. Uses `posture:lieSide` (don't set `root.y`). A held `pose`.

## How
- `posture:"lieSide"`. Bottom (left) arm supports toward the floor: `LeftUpperArm:[0,0,120]`, forearm straight.
- Top (right) arm reaches up: `RightUpperArm:[0,0,90]` (overhead-to-side).
- Body long and straight: legs at rest `*UpLeg:[0,0,180]`, neutral `Spine`.

## Example
- "hold a side plank" -> `{"durationMs":1600,"say":"Side plank.","posture":"lieSide","pose":{"LeftUpperArm":[0,0,120],"LeftForearm":[0,0,0],"RightUpperArm":[0,0,90],"RightForearm":[0,0,0],"LeftUpLeg":[0,0,180],"RightUpLeg":[0,0,180],"Spine":[0,0,0]}}`
