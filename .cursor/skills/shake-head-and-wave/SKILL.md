---
name: shake-head-and-wave
description: Shakes the head no while giving a dismissive flat-hand wave, no thanks. Use when the command mentions no thanks, shake your head and wave it off, decline, not interested, or wave no.
category: gesture
disable-model-invocation: true
subskills: [move-head-and-neck, move-arm, rotate-wrist]
---

# Shake Head and Wave

Wave a flat hand side to side out front while shaking the head no.

## How
- Hand out, flat: RightUpperArm:[75,0,-15], RightForearm:[0,0,15], fingers open.
- Wave + shake the head: wrist rocks and head turns left/right together. loop:2.

## Example
- "no thanks" -> {"durationMs":1600,"say":"No no, Im good, thanks.","sequence":{"loop":2,"frames":[{"t":0,"pose":{"RightUpperArm":[75,0,-15],"RightForearm":[0,0,15],"RightHand":[0,0,25],"RightIndex1":[0,0,0],"RightMiddle1":[0,0,0],"RightRing1":[0,0,0],"RightPinky1":[0,0,0],"Neck":[0,-18,0],"Head":[0,-20,0]}},{"t":0.5,"pose":{"RightHand":[0,0,-25],"Neck":[0,18,0],"Head":[0,20,0]}},{"t":1,"pose":{"RightHand":[0,0,25],"Neck":[0,-18,0],"Head":[0,-20,0]}}]}}
