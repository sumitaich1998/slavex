---
name: mime-leaning-on-wall
description: Mimes casually leaning an elbow on an invisible wall with a relaxed slouch. Use when the command mentions lean on a wall, mime a wall, lean casually, or invisible wall lean.
category: action
disable-model-invocation: true
subskills: [move-arm, move-torso, balance-and-posture]
---
# mime-leaning-on-wall

The classic gag: prop an elbow high on an invisible wall to one side and slouch casually against it, weight shifted that way. A held `pose` (the comedy is in holding it).

## How
- Prop the elbow up to the side: `RightUpperArm:[80,0,-40]`,`RightForearm:[0,0,30]`.
- Slouch toward the wall: `Spine:[0,0,12]`,`Chest:[0,0,6]`, head tilted (`Head:[0,-15,0]`), shift weight (`root.x:0.15`).
- Cross the near ankle a touch (`LeftUpLeg:[5,0,160]`); other arm relaxed (`LeftUpperArm:[0,0,85]`).

## Example
- "lean on an invisible wall" -> `{"durationMs":1800,"say":"Just chillin'.","pose":{"RightUpperArm":[80,0,-40],"RightForearm":[0,0,30],"Spine":[0,0,12],"Chest":[0,0,6],"Head":[0,-15,0],"LeftUpLeg":[5,0,160],"RightUpLeg":[0,0,180],"LeftUpperArm":[0,0,85]},"root":{"x":0.15}}`
