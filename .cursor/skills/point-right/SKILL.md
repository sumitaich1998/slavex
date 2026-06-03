---
name: point-right
description: Extends the right arm out to the side with the index finger to point to the character's right. Use when the command mentions point right, point to the right, "over to your right", "that side", or indicating something to the right.
category: gesture
disable-model-invocation: true
subskills: [move-arm, move-hand-and-fingers]
---

# Point Right

The right arm extends straight out to the side, index finger pointing to the
character's right.

## How (right arm is the natural choice; for the left hand across the body use
`LeftUpperArm:[0,0,180]`)
- Aim the right arm out horizontal: `RightUpperArm:[0,0,0]`, `RightForearm:[0,0,0]`.
- Point shape: right index `[0,0,0]` (all 3 segments); curl middle/ring/pinky
  `[80,0,0]/[80,0,0]/[70,0,0]`; tuck thumb (`RightThumb1:[60,0,40]`,
  `RightThumb2:[50,0,0]`).

## Example
- "point to the right" -> {"durationMs":700,"say":"Over to the right.","lookAt":[4,1.4,0],"pose":{"RightUpperArm":[0,0,0],"RightForearm":[0,0,0],"RightIndex1":[0,0,0],"RightIndex2":[0,0,0],"RightIndex3":[0,0,0],"RightMiddle1":[80,0,0],"RightMiddle2":[80,0,0],"RightMiddle3":[70,0,0],"RightRing1":[80,0,0],"RightRing2":[80,0,0],"RightRing3":[70,0,0],"RightPinky1":[80,0,0],"RightPinky2":[80,0,0],"RightPinky3":[70,0,0],"RightThumb1":[60,0,40],"RightThumb2":[50,0,0]}}
