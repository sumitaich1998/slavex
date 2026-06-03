---
name: mime-walking-against-wind
description: Mimes struggling forward against a strong wind, leaning hard into it with the arms shielding and tiny laboring steps. Use when the command mentions walking against the wind, lean into the wind, or windstorm mime.
category: action
disable-model-invocation: true
subskills: [move-torso, move-leg, move-arm, balance-and-posture]
---
# mime-walking-against-wind

Lean the whole body hard forward into an unseen gale, arms up shielding the face, taking tiny straining steps that barely make progress (`root.z` creeps). Loop.

## How
- Lean & shield: `Spine:[35,0,0]`,`Chest:[15,0,0]`,`Head:[-10,0,0]`, arms up forward (`*UpperArm:[120,0,±10]`, forearms a bit folded).
- Strain a step (`LeftUpLeg:[40,0,0]`,`LeftLeg:[50,0,0]`), then the other; tiny `root.z` gain. Loop.

## Example
- "walk against the wind" -> `{"durationMs":2600,"say":"So... windy!","sequence":{"loop":true,"frames":[{"t":0,"pose":{"Spine":[35,0,0],"Chest":[15,0,0],"Head":[-10,0,0],"LeftUpperArm":[120,0,10],"RightUpperArm":[120,0,-10],"LeftForearm":[0,0,-30],"RightForearm":[0,0,30],"LeftUpLeg":[40,0,0],"LeftLeg":[50,0,0]},"root":{"z":0.1}},{"t":0.5,"pose":{"RightUpLeg":[40,0,0],"RightLeg":[50,0,0],"LeftUpLeg":[10,0,0],"Spine":[40,0,0]},"root":{"z":0.15}},{"t":1,"pose":{"Spine":[35,0,0],"LeftUpLeg":[40,0,0],"LeftLeg":[50,0,0],"RightUpLeg":[10,0,0]},"root":{"z":0.2}}]}}`
