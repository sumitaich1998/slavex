---
name: spray-bottle
description: Sprays a spray bottle forward, squeezing the trigger a few times. Use when the command mentions spray bottle, spritz it, spray the cleaner, mist it, or spray it down.
category: action
disable-model-invocation: true
subskills: [move-arm, move-hand-and-fingers]
---

# Spray a Bottle

Hold a spray bottle out and squeeze the trigger with the index finger a few times.

## How
- Bottle forward: RightUpperArm:[80,0,-8], RightForearm:[0,0,30] + grip, index on the trigger.
- Spray: squeeze the index, small recoil. loop:2.

## Example
- "spray it down" -> {"durationMs":1500,"say":"Spritz.","sequence":{"loop":2,"frames":[{"t":0,"pose":{"RightIndex1":[25,0,0],"RightMiddle1":[45,0,0],"RightRing1":[45,0,0],"RightPinky1":[45,0,0],"RightThumb1":[40,0,40],"RightUpperArm":[80,0,-8],"RightForearm":[0,0,30]}},{"t":0.5,"pose":{"RightIndex1":[60,0,0],"RightForearm":[0,0,36]}},{"t":1,"pose":{"RightIndex1":[25,0,0],"RightForearm":[0,0,30]}}]}}
