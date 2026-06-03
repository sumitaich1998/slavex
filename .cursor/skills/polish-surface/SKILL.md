---
name: polish-surface
description: Polishes a spot on a surface, buffing it in tight circles with a cloth, on a loop. Use when the command mentions polish, buff it, shine it up, wax it, or polish the surface.
category: action
disable-model-invocation: true
subskills: [move-arm]
---

# Polish a Surface

Press a cloth to a spot and buff it in tight circles. Loops.

## How
- Hand to the spot: RightUpperArm:[72,0,-18], RightForearm:[0,0,55].
- Buff: small circles via the wrist and forearm. loop:true.

## Example
- "polish it up" -> {"durationMs":1700,"say":"Shiny.","sequence":{"loop":true,"frames":[{"t":0,"pose":{"RightUpperArm":[72,0,-18],"RightForearm":[0,0,55],"RightHand":[0,0,15]}},{"t":0.5,"pose":{"RightUpperArm":[72,0,-8],"RightForearm":[0,0,48],"RightHand":[0,0,-15]}},{"t":1,"pose":{"RightUpperArm":[72,0,-18],"RightForearm":[0,0,55],"RightHand":[0,0,15]}}]}}
