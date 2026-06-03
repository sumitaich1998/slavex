---
name: floss
description: Does the floss dance, swinging both straight arms from one side of the body to the other while the hips swing the opposite way, on a loop. Use when the command mentions floss, do the floss, or flossing dance.
category: dance
disable-model-invocation: true
subskills: [move-arm, move-torso]
---
# Floss

Swing both straight arms as a unit to one side (one arm in front, one behind)
while the hips swing the OPPOSITE way; then reverse. Loops.

## How
- Keep the arms hanging (`UpperArm` Z at ±90) and swing them fore/aft with X:
  front arm `X:+35`, back arm `X:-35`.
- Swing the hips opposite the arms with `Spine` Z (±10).
- Reverse both every half-cycle. `loop:true`.

## Example
- "do the floss" -> `{"durationMs":2600,"say":"Flossin'!","sequence":{"loop":true,"frames":[{"t":0,"pose":{"LeftUpperArm":[35,0,90],"RightUpperArm":[-35,0,-90],"Spine":[0,0,10]}},{"t":0.5,"pose":{"LeftUpperArm":[-35,0,90],"RightUpperArm":[35,0,-90],"Spine":[0,0,-10]}},{"t":1,"pose":{"LeftUpperArm":[35,0,90],"RightUpperArm":[-35,0,-90],"Spine":[0,0,10]}}]}}`
