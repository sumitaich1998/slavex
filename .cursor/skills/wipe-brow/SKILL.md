---
name: wipe-brow
description: Wipes the forehead with the back of the hand and flicks it away in a relieved "phew". Use when the command mentions wipe your brow, wipe your forehead, "phew", relief, "that was close", or mopping the brow.
category: gesture
disable-model-invocation: true
subskills: [move-arm, bend-elbow]
---

# Wipe Brow

The hand sweeps across the forehead and flicks outward — a relieved "phew".

## How (right hand; mirror to Left by negating the Z values)
- Hand at the forehead: `RightUpperArm:[60,0,30]`, `RightForearm:[0,0,140]`.
- Flick it out to the side: `RightUpperArm:[80,0,10]`, `RightForearm:[0,0,40]`.

## Example
- "wipe your brow" -> {"durationMs":1100,"say":"Phew, that was close!","sequence":{"loop":false,"frames":[{"t":0,"pose":{"RightUpperArm":[60,0,30],"RightForearm":[0,0,140]}},{"t":0.5,"pose":{"RightUpperArm":[60,0,15],"RightForearm":[0,0,130]}},{"t":1,"pose":{"RightUpperArm":[80,0,10],"RightForearm":[0,0,40]}}]}}
