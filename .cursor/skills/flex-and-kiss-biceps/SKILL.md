---
name: flex-and-kiss-biceps
description: Flexes a bicep and kisses it with a cocky turn of the head. Use when the command mentions kiss your biceps, kiss the guns, or flex and kiss.
category: action
disable-model-invocation: true
subskills: [move-arm, move-head-and-neck, move-torso]
---
# flex-and-kiss-biceps

Curl one arm into a big bicep flex, then turn the head down to kiss the peak with a cocky lean, and hold the flex. A non-looping `sequence`.

## How
- Flex: `RightUpperArm:[0,0,-30]`,`RightForearm:[0,0,140]` (peak up), other hand on hip.
- Kiss it: head turns down to the bicep (`Head:[10,-30,0]`), slight lean (`Spine:[0,-10,0]`), forearm a touch higher.
- Hold the flex.

## Example
- "kiss your biceps" -> `{"durationMs":2000,"say":"Mwah! Guns.","sequence":{"loop":false,"frames":[{"t":0,"pose":{"RightUpperArm":[0,0,-30],"RightForearm":[0,0,140],"LeftUpperArm":[0,0,80]}},{"t":0.5,"pose":{"RightUpperArm":[20,0,-10],"RightForearm":[0,0,150],"Head":[10,-30,0],"Spine":[0,-10,0]}},{"t":1,"pose":{"RightUpperArm":[0,0,-30],"RightForearm":[0,0,140],"Head":[0,0,0],"Spine":[0,0,0],"LeftUpperArm":[0,0,80]}}]}}`
