---
name: warm-hands
description: Rubs the palms together briskly to warm them up. Use when the command mentions warm your hands, rub your hands together, or warm up cold hands.
category: emotive
disable-model-invocation: true
subskills: [move-arm]
---
# warm-hands

Bring the hands together in front and rub the palms briskly back and forth to warm up, with a slight cold hunch. Loop with a short `durationMs`.

## How
- Hands together in front: `LeftUpperArm:[90,0,20]`,`LeftForearm:[0,0,-90]`,`RightUpperArm:[90,0,-20]`,`RightForearm:[0,0,90]`, slight hunch (`Spine:[10,0,0]`,`Head:[10,0,0]`).
- Rub: shorten/lengthen the forearm fold so the palms slide (`*Forearm` ~`±20`). Loop.

## Example
- "rub your hands together" -> `{"durationMs":2000,"say":"Brrr, warm up.","sequence":{"loop":true,"frames":[{"t":0,"pose":{"LeftUpperArm":[90,0,20],"LeftForearm":[0,0,-90],"RightUpperArm":[90,0,-20],"RightForearm":[0,0,90],"Spine":[10,0,0],"Head":[10,0,0]}},{"t":0.5,"pose":{"LeftForearm":[0,0,-70],"RightForearm":[0,0,70],"LeftUpperArm":[95,0,10],"RightUpperArm":[95,0,-10]}},{"t":1,"pose":{"LeftForearm":[0,0,-90],"RightForearm":[0,0,90],"LeftUpperArm":[90,0,20],"RightUpperArm":[90,0,-20]}}]}}`
