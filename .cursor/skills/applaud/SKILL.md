---
name: applaud
description: Claps enthusiastically with the hands raised high to applaud or cheer someone on. Use when the command mentions applaud, applause, "give a round of applause", cheer, bravo, well done, or enthusiastic clapping.
category: gesture
disable-model-invocation: true
subskills: [move-arm, bend-elbow, move-hand-and-fingers]
---

# Applaud

Like a clap but bigger and higher — hands raised toward chest/face height with an
energetic loop.

## How
- Raise the arms higher and more forward than a basic clap (`UpperArm` X ~95).
- Big elbow swing, mirrored: right `Forearm` `55` <-> `105`, left `-55` <-> `-105`.
- Use a shorter frame time for an excited tempo.

## Example
- "give a round of applause" -> {"durationMs":1200,"say":"Bravo! Well done!","sequence":{"loop":true,"frames":[{"t":0,"pose":{"RightUpperArm":[95,0,-12],"LeftUpperArm":[95,0,12],"RightForearm":[0,0,55],"LeftForearm":[0,0,-55]}},{"t":0.5,"pose":{"RightUpperArm":[95,0,-30],"LeftUpperArm":[95,0,30],"RightForearm":[0,0,105],"LeftForearm":[0,0,-105]}},{"t":1,"pose":{"RightUpperArm":[95,0,-12],"LeftUpperArm":[95,0,12],"RightForearm":[0,0,55],"LeftForearm":[0,0,-55]}}]}}
