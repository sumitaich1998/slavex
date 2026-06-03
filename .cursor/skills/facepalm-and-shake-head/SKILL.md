---
name: facepalm-and-shake-head
description: Presses a palm to the face while slowly shaking the head in disbelief. Use when the command mentions facepalm and shake your head, unbelievable, smh, cant believe it, or disappointed disbelief.
category: gesture
disable-model-invocation: true
subskills: [move-arm, bend-elbow, move-head-and-neck]
---

# Facepalm and Shake Head

Drop a flat palm onto the face and slowly shake the head no in disbelief.

## How
- Facepalm: RightUpperArm:[50,0,30], RightForearm:[0,0,140], hand flat (move-arm/bend-elbow).
- Shake the head behind the hand (move-head-and-neck). loop:2.

## Example
- "facepalm and shake your head" -> {"durationMs":1700,"say":"Unbelievable. Smh.","sequence":{"loop":2,"frames":[{"t":0,"pose":{"RightUpperArm":[50,0,30],"RightForearm":[0,0,140],"RightHand":[0,0,0],"RightIndex1":[0,0,0],"RightMiddle1":[0,0,0],"RightRing1":[0,0,0],"RightPinky1":[0,0,0],"Neck":[6,-14,0],"Head":[8,-16,0]}},{"t":0.5,"pose":{"Neck":[6,14,0],"Head":[8,16,0]}},{"t":1,"pose":{"Neck":[6,-14,0],"Head":[8,-16,0]}}]}}
