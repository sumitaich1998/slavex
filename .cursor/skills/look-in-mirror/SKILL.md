---
name: look-in-mirror
description: Mimes checking a mirror, leaning in close and tilting the head to inspect the reflection. Use when the command mentions look in the mirror, check the mirror, check yourself out, or look at your reflection.
category: action
disable-model-invocation: true
subskills: [move-torso, move-head-and-neck]
---

# Look in the Mirror

Lean toward a mirror, tilt the head, and inspect the reflection, then straighten.

## How
- Lean in: Spine:[12,0,0], Chest:[6,0,0].
- Tilt and inspect: Head:[0,0,12] then the other way. loop:false.

## Example
- "look in the mirror" -> {"durationMs":1800,"say":"Lookin good.","sequence":{"loop":false,"frames":[{"t":0,"pose":{"Spine":[12,0,0],"Chest":[6,0,0],"Head":[0,0,12]}},{"t":0.5,"pose":{"Head":[0,0,-12],"Neck":[0,8,0]}},{"t":1,"pose":{"Spine":[0,0,0],"Chest":[0,0,0],"Head":[0,0,0],"Neck":[0,0,0]}}]}}
