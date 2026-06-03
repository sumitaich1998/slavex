---
name: volleyball-block
description: Mimes a volleyball block at the net, jumping with both arms thrust straight up and slightly forward. Use when the command mentions volleyball block, block at the net, or stuff block.
category: sport
disable-model-invocation: true
subskills: [move-arm, move-leg, balance-and-posture]
---
# volleyball-block

Jump straight up at the net and press both arms up and slightly forward (penetrating over the net), then land. A short `sequence`.

## How
- Load: knees bent (`*UpLeg:[40,0,0]`,`*Leg:[60,0,0]`), `root.y:-0.2`.
- Block: legs extend, both arms up and forward (`LeftUpperArm:[20,0,-90]`,`RightUpperArm:[20,0,90]`), on toes, `root.y:0.3`.
- Land back to rest.

## Example
- "block at the net" -> `{"durationMs":1400,"say":"Block!","sequence":{"loop":false,"frames":[{"t":0,"pose":{"LeftUpLeg":[40,0,0],"LeftLeg":[60,0,0],"RightUpLeg":[40,0,0],"RightLeg":[60,0,0]},"root":{"y":-0.2}},{"t":0.5,"pose":{"LeftUpLeg":[0,0,180],"RightUpLeg":[0,0,180],"LeftLeg":[0,0,0],"RightLeg":[0,0,0],"LeftUpperArm":[20,0,-90],"RightUpperArm":[20,0,90],"LeftFoot":[60,0,0],"RightFoot":[60,0,0]},"root":{"y":0.3}},{"t":1,"pose":{"LeftUpperArm":[0,0,90],"RightUpperArm":[0,0,-90]},"root":{"y":0}}]}}`
