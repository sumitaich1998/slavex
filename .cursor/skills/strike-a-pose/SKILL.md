---
name: strike-a-pose
description: Snaps sharply into a single striking fashion pose and holds it. Use when the command mentions strike a pose, freeze in a pose, or pose for the camera.
category: action
disable-model-invocation: true
subskills: [move-arm, move-torso, balance-and-posture]
---
# strike-a-pose

From neutral, snap into one bold, asymmetric fashion pose — one arm overhead, the other on the hip, hip cocked, chin angled — and hold. A short `sequence` (snap then hold).

## How
- Snap to: `RightUpperArm:[0,0,-150]` (overhead), `LeftUpperArm:[20,0,60]`,`LeftForearm:[0,0,-90]` (hand on hip), hip cocked (`Spine:[0,15,8]`,`RightUpLeg:[15,0,-150]`), head angled (`Head:[0,-20,0]`).

## Example
- "strike a pose" -> `{"durationMs":1200,"say":"Pose!","sequence":{"loop":false,"frames":[{"t":0,"pose":{"Head":[0,0,0]}},{"t":1,"pose":{"RightUpperArm":[0,0,-150],"LeftUpperArm":[20,0,60],"LeftForearm":[0,0,-90],"Spine":[0,15,8],"Head":[0,-20,0],"RightUpLeg":[15,0,-150]}}]}}`
