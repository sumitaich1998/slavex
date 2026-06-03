---
name: shiver-cold
description: Shivers from the cold, hugging the arms tight to the body and trembling with hunched shoulders. Use when the command mentions shiver, cold, freezing, brr, or shaking from cold.
category: emotive
disable-model-invocation: true
subskills: [move-arm, move-torso]
---
# shiver-cold

Wrap the arms tightly around the body, hunch forward, and tremble with little shoulder shakes. Loop with a short `durationMs` for the shivers.

## How
- Hug self: `LeftUpperArm:[40,0,30]`,`LeftForearm:[0,0,-130]`,`RightUpperArm:[40,0,-30]`,`RightForearm:[0,0,130]`, hunch (`Spine:[20,0,0]`,`Chest:[10,0,0]`,`Head:[10,0,3]`).
- Tremble: tiny accents on the spine/head and shoulder shrugs (`Shoulder` Z ~±10). Loop.

## Example
- "shiver from the cold" -> `{"durationMs":2000,"say":"S-so cold!","sequence":{"loop":true,"frames":[{"t":0,"pose":{"LeftUpperArm":[40,0,30],"LeftForearm":[0,0,-130],"RightUpperArm":[40,0,-30],"RightForearm":[0,0,130],"Spine":[20,0,0],"Chest":[10,0,0],"Head":[10,0,3]}},{"t":0.5,"pose":{"Spine":[22,0,3],"Head":[12,0,-3],"LeftShoulder":[0,0,100],"RightShoulder":[0,0,-100]}},{"t":1,"pose":{"Spine":[20,0,0],"Head":[10,0,3],"LeftShoulder":[0,0,90],"RightShoulder":[0,0,-90]}}]}}`
