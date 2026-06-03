---
name: jab
description: Throws a quick lead (left-hand) straight punch from a boxing guard and snaps it back. Use when the command mentions jab, punch, throw a punch, straight punch, or quick lead hand.
category: sport
disable-model-invocation: true
subskills: [move-arm, bend-elbow, move-torso]
---
# Jab

A fast lead-hand straight punch. Start in a guard (both forearms up by the face),
shoot the left arm straight out, then return to guard.

## How
- Guard: `LeftUpperArm:[80,0,30]`,`LeftForearm:[0,0,-120]`,
  `RightUpperArm:[80,0,-30]`,`RightForearm:[0,0,120]`.
- Jab: extend the left arm forward (`LeftUpperArm:[90,0,0]`,`LeftForearm:[0,0,0]`)
  with a small torso turn `Spine:[0,10,0]`.
- Snap back to guard. Quick `durationMs` (~600). For combos see `boxing-combo`.

## Example
- "throw a jab" -> `{"durationMs":600,"say":"Jab!","sequence":{"loop":false,"frames":[{"t":0,"pose":{"LeftUpperArm":[80,0,30],"LeftForearm":[0,0,-120],"RightUpperArm":[80,0,-30],"RightForearm":[0,0,120]}},{"t":0.5,"pose":{"LeftUpperArm":[90,0,0],"LeftForearm":[0,0,0],"Spine":[0,10,0]}},{"t":1,"pose":{"LeftUpperArm":[80,0,30],"LeftForearm":[0,0,-120],"Spine":[0,0,0]}}]}}`
