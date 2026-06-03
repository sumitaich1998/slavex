---
name: dramatic-collapse
description: Stumbles, clutches dramatically, and crumples to the floor in a theatrical collapse. Use when the command mentions collapse, dramatic collapse, crumple to the floor, or fall down dramatically.
category: emotive
disable-model-invocation: true
subskills: [move-torso, move-leg, balance-and-posture]
---
# dramatic-collapse

A theatrical fall: reach out and clutch, the knees buckle, and the body crumples down to lie on the floor. Uses `posture:lieBack` so the engine grounds the final lying pose (don't set `root.y`). A non-looping `sequence`.

## How
- `posture:"lieBack"`. Clutch & teeter: `RightUpperArm:[120,0,-20]`, `Spine:[10,0,0]`, head back (`Head:[-15,0,0]`).
- Buckle: knees give way and the torso lists (`Spine:[30,0,15]`, `LeftUpLeg:[40,0,0]`,`LeftLeg:[60,0,0]`).
- Crumple to the floor: limbs sprawl (`*UpLeg` low, arms out, `Head:[0,20,0]`).

## Example
- "collapse dramatically" -> `{"durationMs":2400,"say":"I... can't... go on...","posture":"lieBack","sequence":{"loop":false,"frames":[{"t":0,"pose":{"RightUpperArm":[120,0,-20],"Spine":[10,0,0],"Head":[-15,0,0]}},{"t":0.4,"pose":{"Spine":[30,0,15],"Chest":[15,0,8],"LeftUpLeg":[40,0,0],"LeftLeg":[60,0,0],"RightUpperArm":[100,0,0]}},{"t":1,"pose":{"Spine":[0,0,0],"LeftUpLeg":[20,0,0],"RightUpLeg":[10,0,0],"LeftUpperArm":[0,0,60],"RightUpperArm":[0,0,-70],"Head":[0,20,0]}}]}}`
