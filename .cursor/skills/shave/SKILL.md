---
name: shave
description: Mimes shaving, dragging a razor up the cheek and neck with the head tilted, on a loop. Use when the command mentions shave, shaving, razor, shave your face, or shave the beard.
category: action
disable-model-invocation: true
subskills: [move-arm, move-head-and-neck]
---

# Shave

Tilt the head and draw a razor up the cheek and jaw in short strokes. Loops.

## How
- Razor to the jaw: RightUpperArm:[60,0,-15], RightForearm:[0,0,135]; tilt head away (Head:[0,0,12]).
- Stroke up the cheek: small forearm raise. loop:true.

## Example
- "shave your face" -> {"durationMs":2000,"say":"Smooth.","sequence":{"loop":true,"frames":[{"t":0,"pose":{"RightUpperArm":[60,0,-15],"RightForearm":[0,0,135],"Head":[4,0,12]}},{"t":0.5,"pose":{"RightUpperArm":[55,0,-15],"RightForearm":[0,0,150]}},{"t":1,"pose":{"RightUpperArm":[60,0,-15],"RightForearm":[0,0,135]}}]}}
