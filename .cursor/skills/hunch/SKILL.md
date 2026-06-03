---
name: hunch
description: Rounds the upper back and rolls the shoulders forward with the head dropped in a hunched slouch. Use when the command mentions hunch, slouch, "round your shoulders", stoop, "bad posture", cower, or hunching over.
category: gesture
disable-model-invocation: true
subskills: [move-torso, move-head-and-neck]
---

# Hunch

The upper back rounds forward, the shoulders roll in, and the head drops — a
slouched, hunched posture.

## How
- Round the upper torso forward: `Chest:[20,0,0]`, with `Neck:[16,0,0]`,
  `Head:[8,0,0]`.
- Roll the shoulders/arms forward and in: `LeftUpperArm:[20,0,80]`,
  `RightUpperArm:[20,0,-80]`, slight elbow bend (`LeftForearm:[0,0,-25]`,
  `RightForearm:[0,0,25]`).

## Example
- "hunch over" -> {"durationMs":800,"say":"*slouches*","pose":{"Chest":[20,0,0],"Neck":[16,0,0],"Head":[8,0,0],"LeftUpperArm":[20,0,80],"RightUpperArm":[20,0,-80],"LeftForearm":[0,0,-25],"RightForearm":[0,0,25]}}
