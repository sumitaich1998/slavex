---
name: finger-gun
description: Forms a finger gun — index out, thumb up, other fingers curled — aimed forward. Use when the command mentions finger gun, finger guns, "bang bang", "pew pew", "gotcha" gesture, or shooting finger pistols.
category: gesture
disable-model-invocation: true
subskills: [move-arm, move-hand-and-fingers]
---

# Finger Gun

Index finger out as a barrel, thumb up as the hammer, the other fingers curled,
arm aimed forward.

## How (right hand; mirror to Left: thumb Z `-40`)
- Aim the arm forward: `RightUpperArm:[80,0,0]`, `RightForearm:[0,0,10]`.
- Index extended `[0,0,0]` (all 3 segments); thumb up and extended
  (`RightThumb1:[0,0,40]`, `RightThumb2:[0,0,0]`); curl middle/ring/pinky
  `[80,0,0]/[80,0,0]/[70,0,0]`.

## Example
- "make a finger gun" -> {"durationMs":600,"say":"Bang!","pose":{"RightUpperArm":[80,0,0],"RightForearm":[0,0,10],"RightIndex1":[0,0,0],"RightIndex2":[0,0,0],"RightIndex3":[0,0,0],"RightThumb1":[0,0,40],"RightThumb2":[0,0,0],"RightMiddle1":[80,0,0],"RightMiddle2":[80,0,0],"RightMiddle3":[70,0,0],"RightRing1":[80,0,0],"RightRing2":[80,0,0],"RightRing3":[70,0,0],"RightPinky1":[80,0,0],"RightPinky2":[80,0,0],"RightPinky3":[70,0,0]}}
