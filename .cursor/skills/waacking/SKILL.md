---
name: waacking
description: Performs waacking, whipping the arms in fast circles around the head and snapping into sharp poses. Use when the command mentions waacking, whacking, or arm-whip dance.
category: dance
disable-model-invocation: true
subskills: [move-arm, move-head-and-neck]
---
# waacking

Fast, dramatic arm whips: circle an arm around the head, snap it into a pose by the body, switch arms, and finish framing the face — all driven by the arms with sharp head accents. A non-looping `sequence`.

## How
- Whip up and over: `RightUpperArm:[0,0,90]`→`[0,0,-120]`, head turn (`Head:[0,30,0]`).
- Snap across the body: `RightUpperArm:[120,0,0]`,`RightForearm:[0,0,120]`, other arm out (`LeftUpperArm:[0,0,-90]`), head opposite.
- Finish framing the face (`RightForearm:[0,0,140]`,`LeftUpperArm:[0,0,80]`).

## Example
- "do some waacking" -> `{"durationMs":2200,"say":"Whack!","sequence":{"loop":false,"frames":[{"t":0,"pose":{"RightUpperArm":[0,0,90],"RightForearm":[0,0,90]}},{"t":0.3,"pose":{"RightUpperArm":[0,0,-120],"RightForearm":[0,0,0],"Head":[0,30,0]}},{"t":0.6,"pose":{"RightUpperArm":[120,0,0],"RightForearm":[0,0,120],"LeftUpperArm":[0,0,-90],"Head":[0,-20,0]}},{"t":1,"pose":{"RightUpperArm":[0,0,-30],"RightForearm":[0,0,140],"LeftUpperArm":[0,0,80],"Head":[10,0,0]}}]}}`
