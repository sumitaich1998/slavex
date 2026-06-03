---
name: tie-shoes
description: Mimes tying the shoes, crouching down to the foot and working the laces with both hands. Use when the command mentions tie your shoes, tie your laces, do up your shoelaces, or lace up.
category: action
disable-model-invocation: true
subskills: [move-torso, move-arm, bend-knees]
---

# Tie Shoes

Crouch down to one foot and work the laces with both hands, then straighten up.

## How
- Crouch: posture crouch, deep fold Spine:[45,0,0], look down.
- Tie: both hands low together with small loop-tying wiggles. loop:false.

## Example
- "tie your shoes" -> {"durationMs":2200,"say":"Hang on, my laces.","posture":"crouch","sequence":{"loop":false,"frames":[{"t":0,"pose":{"Spine":[45,0,0],"Chest":[15,0,0],"Neck":[20,0,0],"Head":[16,0,0],"LeftUpperArm":[50,0,25],"LeftForearm":[0,0,-90],"RightUpperArm":[50,0,-25],"RightForearm":[0,0,90]}},{"t":0.5,"pose":{"LeftForearm":[0,0,-110],"RightForearm":[0,0,110],"LeftHand":[0,0,20],"RightHand":[0,0,-20]}},{"t":1,"pose":{"LeftForearm":[0,0,-90],"RightForearm":[0,0,90],"LeftHand":[0,0,0],"RightHand":[0,0,0]}}]}}
