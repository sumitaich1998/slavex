---
name: sprawl
description: Performs a wrestling sprawl, dropping from standing to a low prone base by kicking the legs back, then popping back up, via a sequence with root.y. Use when a command mentions sprawl, sprawl out, wrestling sprawl, drop into a sprawl, or kick your legs back and drop.
category: locomotion
disable-model-invocation: true
subskills: [move-arm, move-torso, move-leg]
---

# sprawl

From a stand, kick the legs back and drop the hips low into a sprawl, then recover up.

Composes: move-arm + move-torso + move-leg

## How
- Use a `sequence` with `loop:false`. Beats: stand, kick legs back to a low plank (`Spine`+X~55, arms forward, hips back, `root.y`~-0.55, feet on toes), recover to rest.
- `durationMs` ~1200.

## Example
- "sprawl" -> `{"durationMs":1200,"say":"Sprawl!","sequence":{"loop":false,"frames":[{"t":0,"pose":{"LeftUpLeg":[0,0,180],"RightUpLeg":[0,0,180]},"root":{"y":0}},{"t":0.5,"pose":{"Spine":[55,0,0],"LeftUpperArm":[150,0,90],"RightUpperArm":[150,0,-90],"LeftUpLeg":[-20,0,0],"RightUpLeg":[-20,0,0],"LeftFoot":[60,0,0],"RightFoot":[60,0,0]},"root":{"y":-0.55}},{"t":1,"pose":{"Spine":[0,0,0],"LeftUpperArm":[0,0,90],"RightUpperArm":[0,0,-90],"LeftUpLeg":[0,0,180],"RightUpLeg":[0,0,180],"LeftFoot":[90,0,0],"RightFoot":[90,0,0]},"root":{"y":0}}]}}`

## Limits & posture
Keep ≥1 foot grounded except at a jump's airborne apex; stay inside human joint ranges and keep weight over the support — see `balance-and-posture`.
