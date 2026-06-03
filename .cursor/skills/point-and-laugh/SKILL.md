---
name: point-and-laugh
description: Points at something and laughs mockingly, head tipping back between points. Use when the command mentions point and laugh, mock, laugh at someone, or taunt.
category: emotive
disable-model-invocation: true
subskills: [move-arm, move-torso, move-head-and-neck]
---
# point-and-laugh

Thrust an arm out to point at the target, then tip the head back laughing, repeating the jab-and-laugh. Loop.

## How
- Point: `RightUpperArm:[90,0,0]`, forearm straight, head and torso turned toward it (`Head:[0,10,0]`,`Spine:[0,10,0]`).
- Laugh: head back (`Head:[-20,10,0]`), torso rocks (`Spine:[-8,10,0]`), other hand up, small `root.y` dip. Loop.

## Example
- "point and laugh" -> `{"durationMs":2000,"say":"Hah! Look at that!","sequence":{"loop":true,"frames":[{"t":0,"pose":{"RightUpperArm":[90,0,0],"RightForearm":[0,0,0],"Head":[0,10,0],"Spine":[0,10,0]}},{"t":0.5,"pose":{"Spine":[-8,10,0],"Chest":[-5,5,0],"Head":[-20,10,0],"LeftUpperArm":[30,0,60]},"root":{"y":-0.03}},{"t":1,"pose":{"RightUpperArm":[90,0,0],"Head":[0,10,0],"Spine":[0,10,0]}}]}}`
