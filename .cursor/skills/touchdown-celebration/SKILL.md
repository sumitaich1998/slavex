---
name: touchdown-celebration
description: Celebrates a touchdown, throwing both arms straight up in the referee signal then spiking down. Use when the command mentions touchdown, touchdown celebration, or signal a touchdown.
category: emotive
disable-model-invocation: true
subskills: [move-arm, move-torso]
---
# touchdown-celebration

Throw both arms straight up in the referee's touchdown signal, hold it tall, then spike one arm down in triumph. A non-looping `sequence`.

## How
- Arms up: `LeftUpperArm:[0,0,-90]`,`RightUpperArm:[0,0,90]`, then reach higher (`[0,0,∓160]`), chest up (`Spine:[-8,0,0]`).
- Spike: one arm whips down (`RightUpperArm:[120,0,0]`), torso crunch (`Spine:[15,0,0]`), other arm stays up.

## Example
- "celebrate a touchdown" -> `{"durationMs":2000,"say":"Touchdown!","sequence":{"loop":false,"frames":[{"t":0,"pose":{"LeftUpperArm":[0,0,-90],"RightUpperArm":[0,0,90]}},{"t":0.4,"pose":{"LeftUpperArm":[0,0,-160],"RightUpperArm":[0,0,160],"Spine":[-8,0,0],"Head":[-10,0,0]}},{"t":0.7,"pose":{"RightUpperArm":[-20,0,-90],"RightForearm":[0,0,90],"Spine":[10,0,0]}},{"t":1,"pose":{"RightUpperArm":[120,0,0],"LeftUpperArm":[0,0,-150],"Spine":[15,0,0],"Chest":[8,0,0]}}]}}`
