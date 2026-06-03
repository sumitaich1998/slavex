---
name: statue-freeze
description: Snaps into a heroic statue pose and freezes perfectly still. Use when the command mentions freeze, statue, play a statue, musical statues, or hold still like a statue.
category: action
disable-model-invocation: true
subskills: [move-arm, move-torso, balance-and-posture]
---
# statue-freeze

Strike a noble statue pose — one arm raised as if holding a torch, the other across the chest, gaze off into the distance — and hold it dead still for the rest of the action. A short `sequence` that snaps then holds.

## How
- Snap to the pose: `RightUpperArm:[0,0,-130]` (raised), `LeftUpperArm:[40,0,60]`,`LeftForearm:[0,0,-90]` (across chest), head turned and lifted (`Head:[0,30,0]`,`Chest:[-5,0,0]`).
- Hold the same pose to the end.

## Example
- "freeze like a statue" -> `{"durationMs":1500,"say":"...","sequence":{"loop":false,"frames":[{"t":0,"pose":{"Head":[0,0,0]}},{"t":0.3,"pose":{"RightUpperArm":[0,0,-130],"RightForearm":[0,0,0],"LeftUpperArm":[40,0,60],"LeftForearm":[0,0,-90],"Head":[0,30,0],"Chest":[-5,0,0]}},{"t":1,"pose":{"RightUpperArm":[0,0,-130],"LeftUpperArm":[40,0,60],"LeftForearm":[0,0,-90],"Head":[0,30,0]}}]}}`
