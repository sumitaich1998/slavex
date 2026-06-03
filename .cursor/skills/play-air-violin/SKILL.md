---
name: play-air-violin
description: Plays an air violin, tucking the chin onto a held instrument while the other arm bows back and forth. Use when the command mentions air violin, play violin, tiny violin, or fiddle.
category: action
disable-model-invocation: true
subskills: [move-arm, move-head-and-neck]
---
# play-air-violin

Tuck the chin onto the violin held up in the left hand and saw the bow back and forth with the right arm, swaying with feeling. Loop.

## How
- Hold: left hand up by the chin/shoulder (`LeftUpperArm:[40,0,-70]`,`LeftForearm:[0,0,110]`), chin tucked toward it (`Head:[10,-30,5]`).
- Bow: right arm saws in and out (`RightUpperArm:[70,0,-20]`,`RightForearm:[0,0,60]` ↔ `[50,0,-40]`,`[0,0,30]`). Loop.

## Example
- "play the tiny violin" -> `{"durationMs":2400,"say":"*sweet violin*","sequence":{"loop":true,"frames":[{"t":0,"pose":{"LeftUpperArm":[40,0,-70],"LeftForearm":[0,0,110],"RightUpperArm":[70,0,-20],"RightForearm":[0,0,60],"Head":[10,-30,5],"Spine":[0,-5,0]}},{"t":0.5,"pose":{"RightUpperArm":[50,0,-40],"RightForearm":[0,0,30]}},{"t":1,"pose":{"RightUpperArm":[70,0,-20],"RightForearm":[0,0,60],"LeftUpperArm":[40,0,-70],"LeftForearm":[0,0,110],"Head":[10,-30,5]}}]}}`
