---
name: wind-clock
description: Mimes winding a clock, pinching a small key and twisting it round and round, on a loop. Use when the command mentions wind the clock, wind it up, turn the key, or wind the watch.
category: action
disable-model-invocation: true
subskills: [move-hand-and-fingers, rotate-wrist]
---

# Wind the Clock

Pinch a small winding key and twist it round and round in little turns.

## How
- Pinch up at the clock: RightUpperArm:[55,0,-15], RightForearm:[0,0,100], thumb+index pinch.
- Wind: repeat wrist twist (RightHand Y). loop:true.

## Example
- "wind the clock" -> {"durationMs":1600,"say":"Tick tock.","sequence":{"loop":true,"frames":[{"t":0,"pose":{"RightUpperArm":[55,0,-15],"RightForearm":[0,0,100],"RightThumb1":[50,0,40],"RightIndex1":[55,0,0],"RightHand":[0,40,0]}},{"t":0.5,"pose":{"RightHand":[0,-40,0]}},{"t":1,"pose":{"RightHand":[0,40,0]}}]}}
