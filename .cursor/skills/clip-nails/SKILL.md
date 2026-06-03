---
name: clip-nails
description: Mimes clipping the nails, holding one hand up close and working at it with the other, looking down. Use when the command mentions clip your nails, cut your nails, nail clippers, or trim your nails.
category: action
disable-model-invocation: true
subskills: [move-arm, move-hand-and-fingers, move-head-and-neck]
---

# Clip Nails

Hold one hand up close and clip the nails with the other, head bowed to watch.

## How
- Both hands up at chest, close together: LeftForearm:[0,0,-110], RightForearm:[0,0,110]; look down.
- Clip: tiny right-index taps. loop:2.

## Example
- "clip your nails" -> {"durationMs":1900,"say":"Tidy.","sequence":{"loop":2,"frames":[{"t":0,"pose":{"LeftUpperArm":[55,0,25],"LeftForearm":[0,0,-110],"RightUpperArm":[55,0,-25],"RightForearm":[0,0,110],"Neck":[16,0,0],"Head":[14,0,0],"RightIndex1":[30,0,0]}},{"t":0.5,"pose":{"RightIndex1":[55,0,0]}},{"t":1,"pose":{"RightIndex1":[30,0,0]}}]}}
