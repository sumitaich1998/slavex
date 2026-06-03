---
name: button-shirt
description: Mimes buttoning a shirt, working the fingers down the front of the chest while looking down. Use when the command mentions button your shirt, do up the buttons, button up, or fasten your shirt.
category: action
disable-model-invocation: true
subskills: [move-arm, move-hand-and-fingers, move-head-and-neck]
---

# Button a Shirt

Bring both hands to the chest and work the fingers down the buttons, head bowed.

## How
- Hands to chest: LeftForearm:[0,0,-120], RightForearm:[0,0,120]; look down.
- Button: small pinch taps moving lower each frame. loop:false.

## Example
- "button up your shirt" -> {"durationMs":2000,"say":"Buttoning up.","sequence":{"loop":false,"frames":[{"t":0,"pose":{"LeftUpperArm":[45,0,28],"LeftForearm":[0,0,-120],"RightUpperArm":[45,0,-28],"RightForearm":[0,0,120],"Neck":[16,0,0],"Head":[12,0,0],"LeftIndex1":[40,0,0],"RightIndex1":[40,0,0]}},{"t":0.5,"pose":{"LeftUpperArm":[55,0,24],"RightUpperArm":[55,0,-24],"LeftIndex1":[20,0,0],"RightIndex1":[20,0,0]}},{"t":1,"pose":{"LeftUpperArm":[62,0,22],"RightUpperArm":[62,0,-22]}}]}}
