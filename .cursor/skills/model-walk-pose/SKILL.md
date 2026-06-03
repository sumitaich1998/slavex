---
name: model-walk-pose
description: Struts a short catwalk and finishes with a hand-on-hip model pose. Use when the command mentions catwalk, runway walk, model walk, or strut and pose.
category: action
disable-model-invocation: true
subskills: [walk, move-arm, move-torso]
---
# model-walk-pose

A confident runway moment: take a couple of long strutting steps forward (`root.z`), then plant and hit a hand-on-hip pose with the hip cocked. A non-looping `sequence`.

## How
- Strut: alternate long steps (`*UpLeg` X ~30, slight knee bend), torso sway (`Spine` Z `±5`), arms swinging at the sides, `root.z` advancing.
- Pose: hand on hip (`LeftUpperArm:[20,0,60]`,`LeftForearm:[0,0,-90]`), hip cocked (`Spine:[0,10,8]`,`RightUpLeg:[10,0,-150]`), head angled (`Head:[0,-15,0]`).

## Example
- "do a catwalk" -> `{"durationMs":2600,"say":"Werk.","sequence":{"loop":false,"frames":[{"t":0,"pose":{"LeftUpLeg":[30,0,180],"LeftLeg":[20,0,0],"Spine":[0,0,5],"LeftUpperArm":[0,0,95],"RightUpperArm":[0,0,-95]},"root":{"z":0.5}},{"t":0.5,"pose":{"RightUpLeg":[30,0,180],"RightLeg":[20,0,0],"LeftUpLeg":[0,0,180],"Spine":[0,0,-5]},"root":{"z":1}},{"t":1,"pose":{"LeftUpperArm":[20,0,60],"LeftForearm":[0,0,-90],"Spine":[0,10,8],"Head":[0,-15,0],"RightUpLeg":[10,0,-150]},"root":{"z":1.2}}]}}`
