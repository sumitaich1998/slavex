---
name: pinch-nose
description: Pinches the nose shut and leans away from a bad smell. Use when the command mentions pinch your nose, that stinks, what a smell, hold your nose, or it reeks.
category: gesture
disable-model-invocation: true
subskills: [move-arm, move-head-and-neck]
---

# Pinch the Nose

Pinch the nose with thumb and finger, lean away, and turn the head with a wince.

## How
- Pinch the nose: RightUpperArm:[55,0,-15], RightForearm:[0,0,140], thumb+index.
- Lean away: torso lean + head turn. Held.

## Example
- "that stinks, pinch your nose" -> {"durationMs":1300,"say":"Ugh, what is that smell?","pose":{"RightUpperArm":[55,0,-15],"RightForearm":[0,0,140],"RightThumb1":[40,0,40],"RightIndex1":[55,0,0],"RightMiddle1":[70,0,0],"RightRing1":[70,0,0],"RightPinky1":[70,0,0],"Spine":[0,0,-10],"Neck":[0,-12,0],"Head":[0,-12,0]}}
