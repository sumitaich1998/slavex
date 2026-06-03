---
name: facepalm
description: Brings a flat palm to the face/forehead in exasperation. Use when the command mentions facepalm, "face palm", hand to forehead, "oh no", exasperated, "smh", or palm to the face in disbelief.
category: gesture
disable-model-invocation: true
subskills: [move-arm, bend-elbow, move-head-and-neck]
---

# Facepalm

A flat palm lands on the forehead with the head dipping down — exasperation.

## How (right hand; mirror to Left by negating the Z values)
- Bring the hand up to the face: `RightUpperArm:[50,0,30]`, `RightForearm:[0,0,140]`,
  hand flat with fingers extended.
- Dip the head into the palm: `Neck:[8,0,0]`, `Head:[10,0,0]`.

## Example
- "facepalm" -> {"durationMs":800,"say":"Ugh, oh no.","pose":{"RightUpperArm":[50,0,30],"RightForearm":[0,0,140],"RightHand":[0,0,0],"RightIndex1":[0,0,0],"RightMiddle1":[0,0,0],"RightRing1":[0,0,0],"RightPinky1":[0,0,0],"Neck":[8,0,0],"Head":[10,0,0]}}
