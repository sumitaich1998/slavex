---
name: point-left
description: Extends the left arm out to the side with the index finger to point to the character's left. Use when the command mentions point left, point to the left, "over to your left", "that side", or indicating something to the left.
category: gesture
disable-model-invocation: true
subskills: [move-arm, move-hand-and-fingers]
---

# Point Left

The left arm extends straight out to the side, index finger pointing to the
character's left.

## How (left arm is the natural choice; for the right hand across the body use
`RightUpperArm:[0,0,180]`)
- Aim the left arm out horizontal: `LeftUpperArm:[0,0,0]`, `LeftForearm:[0,0,0]`.
- Point shape: left index `[0,0,0]` (all 3 segments); curl middle/ring/pinky
  `[80,0,0]/[80,0,0]/[70,0,0]`; tuck thumb (`LeftThumb1:[60,0,-40]`,
  `LeftThumb2:[50,0,0]`).

## Example
- "point to the left" -> {"durationMs":700,"say":"Over to the left.","lookAt":[-4,1.4,0],"pose":{"LeftUpperArm":[0,0,0],"LeftForearm":[0,0,0],"LeftIndex1":[0,0,0],"LeftIndex2":[0,0,0],"LeftIndex3":[0,0,0],"LeftMiddle1":[80,0,0],"LeftMiddle2":[80,0,0],"LeftMiddle3":[70,0,0],"LeftRing1":[80,0,0],"LeftRing2":[80,0,0],"LeftRing3":[70,0,0],"LeftPinky1":[80,0,0],"LeftPinky2":[80,0,0],"LeftPinky3":[70,0,0],"LeftThumb1":[60,0,-40],"LeftThumb2":[50,0,0]}}
