---
name: bicep-curls
description: Does dumbbell-style bicep curls, bending both elbows to bring the hands up to the shoulders and back down, on a loop. Use when the command mentions bicep curls, curls, curl the weights, or arm curls.
category: exercise
disable-model-invocation: true
subskills: [bend-elbow, move-arm]
---
# Bicep Curls

Keep the upper arms pinned at the sides and curl the forearms up to the shoulders,
then lower. Loops.

## How
- Upper arms stay at rest (`LeftUpperArm:[0,0,90]`,`RightUpperArm:[0,0,-90]`).
- Curl up: fold the elbows (`LeftForearm:[0,0,-130]`,`RightForearm:[0,0,130]`).
- Lower: forearms back to straight (`[0,0,0]`). `loop:true`.

## Example
- "do some bicep curls" -> `{"durationMs":2600,"say":"Curls for days.","sequence":{"loop":true,"frames":[{"t":0,"pose":{"LeftUpperArm":[0,0,90],"LeftForearm":[0,0,0],"RightUpperArm":[0,0,-90],"RightForearm":[0,0,0]}},{"t":0.5,"pose":{"LeftForearm":[0,0,-130],"RightForearm":[0,0,130]}},{"t":1,"pose":{"LeftForearm":[0,0,0],"RightForearm":[0,0,0]}}]}}`
