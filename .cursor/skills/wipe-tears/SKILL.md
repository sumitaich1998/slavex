---
name: wipe-tears
description: Wipes away tears with a hand, sniffling, with the shoulders drooped in sadness. Use when the command mentions wipe tears, wipe your eyes, crying, or dry your tears.
category: emotive
disable-model-invocation: true
subskills: [move-arm, move-head-and-neck, move-torso]
---
# wipe-tears

A small, sad gesture: bring a hand up to the eye and wipe side to side a couple of times while sniffling, shoulders and head drooped. A non-looping `sequence`.

## How
- Sad set: slight slump (`Spine:[10,0,0]`,`Head:[15,0,0]`).
- Wipe: hand to the eye (`RightUpperArm:[120,0,-20]`,`RightForearm:[0,0,120]`), dab side to side (`Head` Y `±10`, `RightForearm` ~`±10`).
- Lower the hand, still a bit slumped.

## Example
- "wipe your tears" -> `{"durationMs":2200,"say":"*sniff* I'm okay...","sequence":{"loop":false,"frames":[{"t":0,"pose":{"Spine":[10,0,0],"Head":[15,0,0]}},{"t":0.4,"pose":{"RightUpperArm":[120,0,-20],"RightForearm":[0,0,120],"Head":[10,10,0]}},{"t":0.7,"pose":{"RightForearm":[0,0,130],"Head":[10,-10,0]}},{"t":1,"pose":{"RightUpperArm":[0,0,-90],"RightForearm":[0,0,0],"Head":[12,0,0],"Spine":[10,0,0]}}]}}`
