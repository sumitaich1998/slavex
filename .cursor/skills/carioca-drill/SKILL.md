---
name: carioca-drill
description: Performs the carioca grapevine running drill, traveling sideways while the hips rotate and the feet cross over and behind. Use when the command mentions carioca, grapevine drill, or lateral crossover running.
category: exercise
disable-model-invocation: true
subskills: [move-leg, move-torso, balance-and-posture]
---
# carioca-drill

A lateral agility drill: travel sideways (`root.x`) while the hips and torso rotate back and forth and the feet alternate crossing front and behind. Loop.

## How
- Travel sideways with `root.x` each frame (move toward the character's left here).
- Rotate the torso opposite the lead each step: `Spine` Y `+25` ↔ `-25` (`Chest` follows).
- Alternate the trailing foot onto the toe (`*Foot:[60,0,0]`) for the crossover feel.

## Example
- "do the carioca drill" -> `{"durationMs":2400,"say":"Carioca!","sequence":{"loop":true,"frames":[{"t":0,"pose":{"Spine":[0,25,0],"Chest":[0,12,0],"LeftUpLeg":[30,0,180],"RightUpLeg":[15,0,180],"LeftFoot":[60,0,0],"RightFoot":[90,0,0]},"root":{"x":-0.6}},{"t":0.5,"pose":{"Spine":[0,-25,0],"Chest":[0,-12,0],"LeftUpLeg":[15,0,180],"RightUpLeg":[30,0,180],"RightFoot":[60,0,0],"LeftFoot":[90,0,0]},"root":{"x":-1.2}},{"t":1,"pose":{"Spine":[0,25,0],"Chest":[0,12,0],"LeftUpLeg":[30,0,180],"RightUpLeg":[15,0,180],"LeftFoot":[60,0,0],"RightFoot":[90,0,0]},"root":{"x":-1.8}}]}}`
