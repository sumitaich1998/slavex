---
name: open-envelope
description: Mimes opening an envelope, holding it and tearing the flap open along the top. Use when the command mentions open the envelope, open a letter, tear it open, or open the mail.
category: action
disable-model-invocation: true
subskills: [move-arm, move-hand-and-fingers]
---

# Open an Envelope

Hold an envelope in both hands and tear the top flap open, then peek inside.

## How
- Hold up: LeftUpperArm:[55,0,25], LeftForearm:[0,0,-95], RightUpperArm:[55,0,-25], RightForearm:[0,0,95].
- Tear: pull the right hand across, then open the top. loop:false.

## Example
- "open the envelope" -> {"durationMs":1500,"say":"Whats this?","sequence":{"loop":false,"frames":[{"t":0,"pose":{"LeftIndex1":[45,0,0],"LeftMiddle1":[45,0,0],"LeftRing1":[45,0,0],"LeftPinky1":[45,0,0],"LeftThumb1":[40,0,-40],"RightIndex1":[45,0,0],"RightMiddle1":[45,0,0],"RightRing1":[45,0,0],"RightPinky1":[45,0,0],"RightThumb1":[40,0,40],"LeftUpperArm":[55,0,25],"LeftForearm":[0,0,-95],"RightUpperArm":[55,0,-25],"RightForearm":[0,0,95]}},{"t":0.5,"pose":{"RightUpperArm":[55,0,-45],"RightForearm":[0,0,75]}},{"t":1,"pose":{"RightUpperArm":[55,0,-25],"RightForearm":[0,0,95],"Neck":[10,0,0],"Head":[8,0,0]}}]}}
