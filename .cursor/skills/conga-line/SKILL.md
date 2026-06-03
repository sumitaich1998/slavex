---
name: conga-line
description: Performs the conga step, three steps forward then a side kick, traveling along with hands forward. Use when the command mentions conga, conga line, or do the conga.
category: dance
disable-model-invocation: true
subskills: [move-leg, move-arm]
---
# conga-line

The party conga: one-two-three steps forward, then a kick out to the side, repeating as it travels (`root.z`), hands reaching forward as if on the next person's shoulders.

## How
- Hands forward: `LeftUpperArm:[70,0,30]`,`RightUpperArm:[70,0,-30]`, forearms slightly folded.
- Steps 1–3 forward (`*UpLeg` X ~30, `root.z` advancing).
- Kick out to the side (`RightUpLeg:[40,0,-130]`,`RightLeg:[20,0,0]`, `Spine:[0,0,-8]`). Loop.

## Example
- "do the conga" -> `{"durationMs":2400,"say":"Conga!","sequence":{"loop":true,"frames":[{"t":0,"pose":{"LeftUpLeg":[30,0,180],"LeftLeg":[40,0,0],"LeftUpperArm":[70,0,30],"RightUpperArm":[70,0,-30],"LeftForearm":[0,0,-40],"RightForearm":[0,0,40]},"root":{"z":0.4}},{"t":0.5,"pose":{"RightUpLeg":[30,0,180],"RightLeg":[40,0,0],"LeftUpLeg":[0,0,180],"LeftLeg":[0,0,0]},"root":{"z":0.8}},{"t":0.75,"pose":{"RightUpLeg":[40,0,-130],"RightLeg":[20,0,0],"Spine":[0,0,-8]},"root":{"z":1}},{"t":1,"pose":{"RightUpLeg":[0,0,180],"RightLeg":[0,0,0],"Spine":[0,0,0]},"root":{"z":1.2}}]}}`
