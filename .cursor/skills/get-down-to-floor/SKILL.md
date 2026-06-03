---
name: get-down-to-floor
description: Lowers the body down to the floor by folding the legs and dropping root.y deep in a single Action. Use when a command mentions get down, lie down, get on the floor, hit the deck, drop to the ground, lie on the floor, or get low. (To rise again use stand-from-floor.)
category: locomotion
disable-model-invocation: true
subskills: [bend-knees, move-leg, sit-and-stand]
---
# get-down-to-floor
Go from standing to down on the floor. Combine a folded-leg `pose` with a deep `root.y` drop so the body settles to the ground.

## How
- Single `pose` + `root`: fold the legs under (`UpLeg:[80,0,0]`,`Leg:[120,0,0]` both) and tip the torso slightly forward (`Spine:[20,0,0]`); drop `root.y` deep (~-0.8) so the body reaches the floor.
- The rig turns about the vertical axis only, so a fully horizontal lie is stylized as a deep folded low pose — read it as "down on the floor".
- Use a slow, heavy `durationMs` (~1400–1800). Do NOT add `moveTo` (a `root` drop and `moveTo` can't both apply in one Action).

## Example
- "get down on the floor" -> `{"durationMs":1500,"pose":{"LeftUpLeg":[80,0,0],"LeftLeg":[120,0,0],"RightUpLeg":[80,0,0],"RightLeg":[120,0,0],"Spine":[20,0,0]},"root":{"y":-0.8},"say":"Getting down."}`
- "lie down" -> `{"durationMs":1600,"pose":{"LeftUpLeg":[70,0,0],"LeftLeg":[120,0,0],"RightUpLeg":[70,0,0],"RightLeg":[120,0,0],"Spine":[25,0,0],"Chest":[15,0,0]},"root":{"y":-0.85},"say":"Lying down."}`
