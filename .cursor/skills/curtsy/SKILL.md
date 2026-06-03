---
name: curtsy
description: Performs a curtsy — a small knee bend with a slight forward lean and hands out low, as a polite greeting. Use when the command mentions curtsy, curtsey, polite bob, a lady's bow, or a dainty greeting.
category: gesture
disable-model-invocation: true
subskills: [move-leg, move-torso, bend-knees]
---

# Curtsy

A graceful curtsy: bend the knees, dip the body, lean slightly forward, with the
hands out low as if holding a skirt.

## How
- Bend both knees and dip: `LeftUpLeg:[18,0,180]`, `RightUpLeg:[18,0,180]`,
  `LeftLeg:[25,0,0]`, `RightLeg:[25,0,0]`, with `root:{ "y": -0.12 }`.
- Slight forward lean and small head bow: `Spine:[10,0,0]`, `Head:[8,0,0]`.
- Hands out low to the sides: `LeftUpperArm:[10,0,55]`, `RightUpperArm:[10,0,-55]`,
  `LeftForearm:[0,0,-30]`, `RightForearm:[0,0,30]`.

## Example
- "do a curtsy" -> {"durationMs":1100,"say":"Charmed.","pose":{"LeftUpLeg":[18,0,180],"RightUpLeg":[18,0,180],"LeftLeg":[25,0,0],"RightLeg":[25,0,0],"Spine":[10,0,0],"Head":[8,0,0],"LeftUpperArm":[10,0,55],"RightUpperArm":[10,0,-55],"LeftForearm":[0,0,-30],"RightForearm":[0,0,30]},"root":{"y":-0.12}}
