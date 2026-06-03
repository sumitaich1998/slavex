---
name: zip-lips
description: Zips the lips shut, dragging a pinched finger across the mouth and turning a lock. Use when the command mentions zip it, my lips are sealed, lock it up, zip your lips, or I wont tell.
category: gesture
disable-model-invocation: true
subskills: [move-arm, move-hand-and-fingers]
---

# Zip the Lips

Drag a pinched fingertip across the lips, then twist a little lock and toss the key.

## How
- Pinch at one corner of the mouth: RightUpperArm:[55,0,-15], RightForearm:[0,0,140], thumb+index.
- Drag across, then a twist (lock) and a small flick (toss the key). loop:false.

## Example
- "my lips are sealed" -> {"durationMs":1600,"say":"My lips are sealed.","sequence":{"loop":false,"frames":[{"t":0,"pose":{"RightUpperArm":[55,0,-30],"RightForearm":[0,0,140],"RightThumb1":[40,0,40],"RightIndex1":[50,0,0]}},{"t":0.5,"pose":{"RightUpperArm":[55,0,10],"RightForearm":[0,0,135]}},{"t":1,"pose":{"RightUpperArm":[55,0,20],"RightForearm":[0,0,120],"RightHand":[0,60,0]}}]}}
