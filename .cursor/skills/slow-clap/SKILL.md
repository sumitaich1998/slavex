---
name: slow-clap
description: A slow, deliberate, wide clap with long pauses between each one. Use when the command mentions slow clap, slow clapping, sarcastic applause, or a slow round of applause.
category: gesture
disable-model-invocation: true
subskills: [move-arm, bend-elbow]
---

# Slow Clap

Bring the hands wide apart, then together in a big slow clap, with a pause, again.

## How
- Wide apart: both UpperArm:[60,0,±45], forearms open.
- Together at center: forearms fold so the hands meet; slow. loop:true.

## Example
- "give a slow clap" -> {"durationMs":2600,"say":"Well... done.","sequence":{"loop":true,"frames":[{"t":0,"pose":{"LeftUpperArm":[60,0,45],"LeftForearm":[0,0,-55],"RightUpperArm":[60,0,-45],"RightForearm":[0,0,55]}},{"t":0.5,"pose":{"LeftUpperArm":[55,0,20],"LeftForearm":[0,0,-95],"RightUpperArm":[55,0,-20],"RightForearm":[0,0,95]}},{"t":1,"pose":{"LeftUpperArm":[60,0,45],"LeftForearm":[0,0,-55],"RightUpperArm":[60,0,-45],"RightForearm":[0,0,55]}}]}}
