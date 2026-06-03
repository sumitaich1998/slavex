---
name: jazz-hands
description: Holds both hands up and out with fingers spread and wiggling, in a showy jazz-hands flourish. Use when the command mentions jazz hands, "ta-da", razzle dazzle, spirit fingers, showbiz hands, or a sparkly hand flourish.
category: gesture
disable-model-invocation: true
subskills: [move-arm, move-hand-and-fingers]
---

# Jazz Hands

Both hands up and out, fingers spread wide, wiggling for a showbiz flourish.

## How
- Arms out and slightly up and forward: `RightUpperArm:[30,0,40]`,
  `LeftUpperArm:[30,0,-40]`, with a light elbow bend (`RightForearm:[0,0,40]`,
  `LeftForearm:[0,0,-40]`).
- Fingers spread/extended (leave them at rest-extended); thumbs splayed.
- Wiggle by rocking both wrists on Z in opposite phase (`Hand` Z `±20`), looping.

## Example
- "do jazz hands" -> {"durationMs":1400,"say":"Ta-da!","sequence":{"loop":true,"frames":[{"t":0,"pose":{"RightUpperArm":[30,0,40],"LeftUpperArm":[30,0,-40],"RightForearm":[0,0,40],"LeftForearm":[0,0,-40],"RightHand":[0,0,20],"LeftHand":[0,0,-20]}},{"t":0.5,"pose":{"RightUpperArm":[30,0,40],"LeftUpperArm":[30,0,-40],"RightForearm":[0,0,40],"LeftForearm":[0,0,-40],"RightHand":[0,0,-20],"LeftHand":[0,0,20]}},{"t":1,"pose":{"RightUpperArm":[30,0,40],"LeftUpperArm":[30,0,-40],"RightForearm":[0,0,40],"LeftForearm":[0,0,-40],"RightHand":[0,0,20],"LeftHand":[0,0,-20]}}]}}
