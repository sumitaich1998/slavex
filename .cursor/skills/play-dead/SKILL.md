---
name: play-dead
description: Drops the character to the floor and lies limp playing dead. Use when the user says play dead, pretend to be dead, drop dead, or go limp on the floor.
category: action
disable-model-invocation: true
subskills: [move-torso, move-leg, balance-and-posture]
---

# play-dead

Flop limp to the floor: `posture:"lieBack"` (or lieFront) with the limbs left slack. Use a quick drop.

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "play dead" -> {"durationMs":900,"posture":"lieBack","pose":{"LeftUpperArm":[0,0,60],"RightUpperArm":[0,0,-60]},"say":"X_X"}
