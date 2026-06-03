---
name: tip-hat
description: Tips an imaginary hat with a polite nod of the head. Use when the command mentions tip your hat, doff your cap, howdy, or a polite hat tip.
category: emotive
disable-model-invocation: true
subskills: [move-arm, move-head-and-neck]
---
# tip-hat

A courteous gesture: reach up to the brim of an imaginary hat, dip the head in a small nod, then lower the hand. A non-looping `sequence`.

## How
- Reach to the brim: `RightUpperArm:[120,0,-20]`,`RightForearm:[0,0,90]`, small nod (`Head:[15,0,0]`,`Neck:[8,0,0]`).
- Lower the hand back to rest, head up.

## Example
- "tip your hat" -> `{"durationMs":1600,"say":"Howdy, ma'am.","sequence":{"loop":false,"frames":[{"t":0,"pose":{"Head":[0,0,0]}},{"t":0.5,"pose":{"RightUpperArm":[120,0,-20],"RightForearm":[0,0,90],"Head":[15,0,0],"Neck":[8,0,0]}},{"t":1,"pose":{"RightUpperArm":[0,0,-90],"RightForearm":[0,0,0],"Head":[0,0,0]}}]}}`
