---
name: rub-hands-together
description: Rubs the hands together eagerly in anticipation, leaning in, on a loop. Use when the command mentions rub your hands together, here we go, cant wait, scheming, excellent, or eager anticipation.
category: gesture
disable-model-invocation: true
subskills: [move-arm, move-torso]
---

# Rub Hands Together

Rub both hands together briskly at the chest, leaning in with eager glee.

## How
- Hands together: both forearms folded mid + light grip; slight lean in.
- Rub: slide the forearms back and forth past each other. loop:true.

## Example
- "rub your hands together" -> {"durationMs":1600,"say":"Ohh, excellent.","sequence":{"loop":true,"frames":[{"t":0,"pose":{"LeftUpperArm":[55,0,26],"LeftForearm":[0,0,-100],"RightUpperArm":[55,0,-26],"RightForearm":[0,0,100],"Spine":[8,0,0]}},{"t":0.5,"pose":{"LeftForearm":[0,0,-85],"RightForearm":[0,0,115]}},{"t":1,"pose":{"LeftForearm":[0,0,-100],"RightForearm":[0,0,100]}}]}}
