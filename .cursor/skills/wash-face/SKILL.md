---
name: wash-face
description: Mimes washing the face, cupping water up to the face and scrubbing with both hands, head down, on a loop. Use when the command mentions wash your face, splash water, rinse your face, or freshen up.
category: action
disable-model-invocation: true
subskills: [move-arm, move-head-and-neck]
---

# Wash Face

Cup water up to the face and scrub both hands over it, head dipped. Loops.

## How
- Hands to face: LeftUpperArm:[95,0,15], LeftForearm:[0,0,-120], RightUpperArm:[95,0,-15], RightForearm:[0,0,120]; head down.
- Scrub: small circular forearm wobble. loop:true.

## Example
- "wash your face" -> {"durationMs":2200,"say":"Splash.","sequence":{"loop":true,"frames":[{"t":0,"pose":{"LeftUpperArm":[95,0,15],"LeftForearm":[0,0,-120],"RightUpperArm":[95,0,-15],"RightForearm":[0,0,120],"Neck":[14,0,0],"Head":[12,0,0]}},{"t":0.5,"pose":{"LeftForearm":[0,0,-130],"RightForearm":[0,0,130]}},{"t":1,"pose":{"LeftForearm":[0,0,-120],"RightForearm":[0,0,120]}}]}}
