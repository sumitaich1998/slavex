---
name: cross
description: Throws a powerful rear (right-hand) straight cross with hip and torso rotation, then returns to guard. Use when the command mentions cross, right cross, straight right, or power punch.
category: sport
disable-model-invocation: true
subskills: [move-arm, bend-elbow, move-torso]
---
# Cross

A rear-hand straight punch driven by torso rotation. From a guard, fire the right
arm straight out as the hips/chest rotate toward the left.

## How
- Guard: forearms up by the face (as in `jab`).
- Cross: extend the right arm (`RightUpperArm:[90,0,0]`,`RightForearm:[0,0,0]`)
  while rotating the torso left `Spine:[0,-25,0]`,`Chest:[0,-15,0]`.
- Return to guard. Slightly slower/heavier than a jab.

## Example
- "throw a right cross" -> `{"durationMs":700,"say":"Cross!","sequence":{"loop":false,"frames":[{"t":0,"pose":{"LeftUpperArm":[80,0,30],"LeftForearm":[0,0,-120],"RightUpperArm":[80,0,-30],"RightForearm":[0,0,120]}},{"t":0.5,"pose":{"RightUpperArm":[90,0,0],"RightForearm":[0,0,0],"Spine":[0,-25,0],"Chest":[0,-15,0]}},{"t":1,"pose":{"RightUpperArm":[80,0,-30],"RightForearm":[0,0,120],"Spine":[0,0,0],"Chest":[0,0,0]}}]}}`
