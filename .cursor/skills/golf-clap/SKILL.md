---
name: golf-clap
description: A polite, restrained clap — small, quiet, low hand taps. Use when the command mentions golf clap, polite clap, light applause, slow clap, mild or sarcastic clapping, or a subtle round of applause.
category: gesture
disable-model-invocation: true
subskills: [move-arm, bend-elbow, move-hand-and-fingers]
---

# Golf Clap

A polite, understated clap: hands kept low and the motion small and gentle, looped
just a few times.

## How
- Hands lower than a normal clap (`UpperArm` X ~70) and close together.
- Tiny elbow swing, mirrored: right `Forearm` `70` <-> `85`, left `-70` <-> `-85`.
- Loop only a few times (`loop:3`) and keep it slow.

## Example
- "give a polite golf clap" -> {"durationMs":1600,"say":"Well played.","sequence":{"loop":3,"frames":[{"t":0,"pose":{"RightUpperArm":[70,0,-15],"LeftUpperArm":[70,0,15],"RightForearm":[0,0,70],"LeftForearm":[0,0,-70]}},{"t":0.5,"pose":{"RightUpperArm":[70,0,-22],"LeftUpperArm":[70,0,22],"RightForearm":[0,0,85],"LeftForearm":[0,0,-85]}},{"t":1,"pose":{"RightUpperArm":[70,0,-15],"LeftUpperArm":[70,0,15],"RightForearm":[0,0,70],"LeftForearm":[0,0,-70]}}]}}
