---
name: vogue
description: Strikes a series of sharp voguing arm frames around the face and body with crisp head turns. Use when the command mentions vogue, voguing, or strike vogue frames.
category: dance
disable-model-invocation: true
subskills: [move-arm, move-head-and-neck]
---
# vogue

Crisp, angular arm "frames" snapping around the head and body, each held briefly with a head turn. A non-looping `sequence` of poses.

## How
- Frame 1: right arm bent across high (`RightUpperArm:[0,0,90]`,`RightForearm:[0,0,90]`), left arm forward, head turned (`Head:[0,30,0]`).
- Frame 2: switch sides (mirror), head opposite.
- Frame 3: one arm overhead reaching (`LeftUpperArm:[0,0,-150]`), the other framing the face.
- Settle into a final frame.

## Example
- "vogue" -> `{"durationMs":2400,"say":"Vogue.","sequence":{"loop":false,"frames":[{"t":0,"pose":{"RightUpperArm":[0,0,90],"RightForearm":[0,0,90],"LeftUpperArm":[90,0,0],"Head":[0,30,0]}},{"t":0.33,"pose":{"LeftUpperArm":[0,0,-90],"LeftForearm":[0,0,-90],"RightUpperArm":[90,0,0],"RightForearm":[0,0,0],"Head":[0,-30,0]}},{"t":0.66,"pose":{"LeftUpperArm":[0,0,-150],"RightUpperArm":[120,0,0],"RightForearm":[0,0,120],"Head":[20,0,0]}},{"t":1,"pose":{"RightUpperArm":[0,0,90],"LeftUpperArm":[0,0,-90],"LeftForearm":[0,0,-90],"RightForearm":[0,0,90],"Head":[0,0,0]}}]}}`
