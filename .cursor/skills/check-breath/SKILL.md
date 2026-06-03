---
name: check-breath
description: Checks the breath by cupping a hand to the mouth, breathing into it, and sniffing. Use when the command mentions check your breath, smell your breath, breath check, or is my breath okay.
category: gesture
disable-model-invocation: true
subskills: [move-arm, move-head-and-neck]
---

# Check Breath

Cup a hand in front of the mouth, breathe out into it, then sniff to check.

## How
- Cup at the mouth: RightUpperArm:[55,0,-15], RightForearm:[0,0,135], fingers cupped.
- Breathe then sniff: small head dip and a wince. loop:false.

## Example
- "check your breath" -> {"durationMs":1500,"say":"Hmm, minty enough.","sequence":{"loop":false,"frames":[{"t":0,"pose":{"RightUpperArm":[55,0,-15],"RightForearm":[0,0,135],"RightIndex1":[40,0,0],"RightMiddle1":[40,0,0],"RightRing1":[40,0,0],"RightPinky1":[40,0,0]}},{"t":0.5,"pose":{"RightForearm":[0,0,128],"Neck":[8,0,0],"Head":[8,0,0]}},{"t":1,"pose":{"RightForearm":[0,0,135],"Neck":[0,0,0],"Head":[0,0,0]}}]}}
