---
name: dab
description: Performs a dab, dropping the head into one bent elbow while the other arm points up and across diagonally. Use when the command mentions dab, do a dab, or hit the dab.
category: dance
disable-model-invocation: true
subskills: [move-arm, move-head-and-neck]
---
# dab

The dab: snap the head down into the crook of one bent arm while the other arm shoots straight out and up on the same diagonal. A quick non-looping `sequence`.

## How
- Start at rest (arms down).
- Dab: right arm folds up across the face (`RightUpperArm:[120,0,-30]`,`RightForearm:[0,0,120]`), left arm extends up the diagonal (`LeftUpperArm:[0,0,-150]`), head ducks into the elbow (`Head:[20,-20,0]`,`Neck:[15,0,0]`), slight torso lean (`Spine:[10,-10,0]`).

## Example
- "hit the dab" -> `{"durationMs":1000,"say":"Dab!","sequence":{"loop":false,"frames":[{"t":0,"pose":{"LeftUpperArm":[0,0,90],"RightUpperArm":[0,0,-90]}},{"t":1,"pose":{"RightUpperArm":[120,0,-30],"RightForearm":[0,0,120],"LeftUpperArm":[0,0,-150],"LeftForearm":[0,0,0],"Head":[20,-20,0],"Neck":[15,0,0],"Spine":[10,-10,0]}}]}}`
