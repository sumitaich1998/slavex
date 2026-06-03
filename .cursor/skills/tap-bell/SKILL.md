---
name: tap-bell
description: Mimes ringing a desk bell, tapping the top of it with the flat of the palm. Use when the command mentions ring the bell, desk bell, service bell, ding the bell, or tap the bell.
category: action
disable-model-invocation: true
subskills: [move-arm, move-hand-and-fingers]
---

# Tap a Desk Bell

Reach a flat hand out over a counter bell and tap the top with the palm.

## How
- Hand over the bell: RightUpperArm:[72,0,-15], RightForearm:[0,0,55], palm flat.
- Tap: punch the palm down and back. loop:2.

## Example
- "ring the desk bell" -> {"durationMs":1200,"say":"Ding!","sequence":{"loop":2,"frames":[{"t":0,"pose":{"RightUpperArm":[72,0,-15],"RightForearm":[0,0,55],"RightHand":[-15,0,0]}},{"t":0.5,"pose":{"RightForearm":[0,0,42]}},{"t":1,"pose":{"RightForearm":[0,0,55]}}]}}
