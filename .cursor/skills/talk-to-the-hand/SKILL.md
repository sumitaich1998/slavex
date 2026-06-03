---
name: talk-to-the-hand
description: Throws up a flat palm toward someone while turning the face away dismissively. Use when the command mentions talk to the hand, not listening, whatever, the hand, or dismiss someone.
category: gesture
disable-model-invocation: true
subskills: [move-arm, move-head-and-neck]
---

# Talk to the Hand

Shove a flat palm out toward someone and turn the head pointedly away.

## How
- Palm out to the side: RightUpperArm:[80,0,-20], RightForearm:[0,0,10], fingers up and open.
- Turn the face away (head Y to the left). Held.

## Example
- "talk to the hand" -> {"durationMs":1300,"say":"Mm, talk to the hand.","pose":{"RightUpperArm":[80,0,-20],"RightForearm":[0,0,10],"RightHand":[-30,0,0],"RightIndex1":[0,0,0],"RightMiddle1":[0,0,0],"RightRing1":[0,0,0],"RightPinky1":[0,0,0],"Neck":[0,-25,0],"Head":[0,-25,0]}}
