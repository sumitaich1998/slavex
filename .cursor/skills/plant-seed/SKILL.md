---
name: plant-seed
description: Plants a seed, crouching to dig a small hole, drop a seed in, and pat the soil. Use when the command mentions plant a seed, plant it, sow seeds, plant a flower, or put it in the dirt.
category: action
disable-model-invocation: true
subskills: [move-torso, move-arm]
---

# Plant a Seed

Crouch low, scoop a little hole, drop a seed, and pat the soil down.

## How
- Crouch: posture crouch, lean Spine:[32,0,0], look down.
- Dig, drop, pat: right hand scoops, pinches, then pats. loop:false.

## Example
- "plant a seed" -> {"durationMs":2000,"say":"Grow well.","posture":"crouch","sequence":{"loop":false,"frames":[{"t":0,"pose":{"Spine":[32,0,0],"Neck":[20,0,0],"Head":[16,0,0],"RightUpperArm":[55,0,-20],"RightForearm":[0,0,70]}},{"t":0.5,"pose":{"RightThumb1":[50,0,40],"RightIndex1":[55,0,0],"RightForearm":[0,0,80]}},{"t":1,"pose":{"RightHand":[-15,0,0],"RightForearm":[0,0,75],"RightIndex1":[0,0,0],"RightThumb1":[0,0,40]}}]}}
