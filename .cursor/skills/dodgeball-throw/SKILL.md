---
name: dodgeball-throw
description: Mimes a hard overhand dodgeball throw with a big torso rotation and follow-through. Use when the command mentions dodgeball throw, throw a dodgeball, or peg someone out.
category: sport
disable-model-invocation: true
subskills: [move-arm, move-torso]
---
# dodgeball-throw

Cock the ball back behind the shoulder, wind the torso, then whip the arm over the top and follow through across the body. A short `sequence`.

## How
- Cock: `RightUpperArm:[-20,0,-110]`,`RightForearm:[0,0,90]`, torso wound (`Spine:[0,25,0]`).
- Throw & follow: `RightUpperArm:[100,0,0]`, forearm straight, torso unwinds (`Spine:[10,-25,0]`), off-arm out (`LeftUpperArm:[0,0,90]`).

## Example
- "throw a dodgeball" -> `{"durationMs":1100,"say":"Dodge this!","sequence":{"loop":false,"frames":[{"t":0,"pose":{"RightUpperArm":[-20,0,-110],"RightForearm":[0,0,90],"Spine":[0,25,0]}},{"t":1,"pose":{"RightUpperArm":[100,0,0],"RightForearm":[0,0,0],"Spine":[10,-25,0],"Chest":[5,-12,0],"LeftUpperArm":[0,0,90]}}]}}`
