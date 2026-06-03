---
name: standing-ovation
description: Gives a standing ovation, clapping enthusiastically up high while standing tall. Use when the command mentions standing ovation, bravo, give a standing ovation, or applaud wildly. (For a polite clap use applaud.)
category: emotive
disable-model-invocation: true
subskills: [move-arm]
---
# standing-ovation

Big, enthusiastic clapping held high in front of the chest/face, standing tall and proud — a rousing ovation. Loop.

## How
- Hands apart, high: `LeftUpperArm:[100,0,30]`,`LeftForearm:[0,0,-70]`,`RightUpperArm:[100,0,-30]`,`RightForearm:[0,0,70]`.
- Clap together: forearms swing in (`LeftForearm:[0,0,-30]`,`RightForearm:[0,0,30]`), then apart. Loop.

## Example
- "give a standing ovation" -> `{"durationMs":2200,"say":"Bravo! Bravo!","sequence":{"loop":true,"frames":[{"t":0,"pose":{"LeftUpperArm":[100,0,30],"LeftForearm":[0,0,-70],"RightUpperArm":[100,0,-30],"RightForearm":[0,0,70],"Head":[-5,0,0]}},{"t":0.5,"pose":{"LeftUpperArm":[110,0,10],"RightUpperArm":[110,0,-10],"LeftForearm":[0,0,-30],"RightForearm":[0,0,30]}},{"t":1,"pose":{"LeftUpperArm":[100,0,30],"LeftForearm":[0,0,-70],"RightUpperArm":[100,0,-30],"RightForearm":[0,0,70]}}]}}`
