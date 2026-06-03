---
name: facepalm-double
description: Drops both flat palms onto the face with the head bowed in deep exasperation. Use when the command mentions double facepalm, both hands on your face, oh no no no, hands over your face, or utter disbelief.
category: gesture
disable-model-invocation: true
subskills: [move-arm, move-head-and-neck]
---

# Double Facepalm

Both flat palms land on the face and the head bows down — total exasperation.

## How
- Both hands to the face: LeftUpperArm:[50,0,-30], LeftForearm:[0,0,-140], RightUpperArm:[50,0,30], RightForearm:[0,0,140], palms flat.
- Bow the head into the hands. Held.

## Example
- "double facepalm" -> {"durationMs":1000,"say":"Oh no... no no no.","pose":{"LeftUpperArm":[50,0,-30],"LeftForearm":[0,0,-140],"LeftHand":[0,0,0],"RightUpperArm":[50,0,30],"RightForearm":[0,0,140],"RightHand":[0,0,0],"LeftIndex1":[0,0,0],"RightIndex1":[0,0,0],"Neck":[10,0,0],"Head":[14,0,0]}}
