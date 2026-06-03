---
name: thumb-nose
description: Puts the thumb to the nose with fingers splayed and wiggling, a cheeky taunt. Use when the command mentions thumb your nose, thumbing the nose, "nyah nyah", taunt, mock, cheeky gesture, or making fun.
category: gesture
disable-model-invocation: true
subskills: [move-arm, move-hand-and-fingers]
---

# Thumb to Nose

Thumb touches the nose, fingers spread and wiggling — a playful taunt.

## How (right hand; mirror to Left by negating the Z values)
- Bring the hand up to the face: `RightUpperArm:[50,0,30]`, `RightForearm:[0,0,140]`.
- Thumb extended toward the nose (`RightThumb1:[0,0,40]`); fingers extended and
  splayed.
- Wiggle the fingers by flexing the upper segments back and forth, looped.

## Example
- "thumb your nose" -> {"durationMs":1300,"say":"Nyah nyah!","sequence":{"loop":2,"frames":[{"t":0,"pose":{"RightUpperArm":[50,0,30],"RightForearm":[0,0,140],"RightThumb1":[0,0,40],"RightIndex1":[0,0,0],"RightIndex2":[0,0,0],"RightMiddle1":[0,0,0],"RightMiddle2":[0,0,0],"RightRing1":[0,0,0],"RightRing2":[0,0,0],"RightPinky1":[0,0,0],"RightPinky2":[0,0,0]}},{"t":0.5,"pose":{"RightIndex2":[35,0,0],"RightMiddle2":[35,0,0],"RightRing2":[35,0,0],"RightPinky2":[35,0,0]}},{"t":1,"pose":{"RightIndex2":[0,0,0],"RightMiddle2":[0,0,0],"RightRing2":[0,0,0],"RightPinky2":[0,0,0]}}]}}
