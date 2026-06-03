---
name: drum-fingers
description: Drums the fingers on a surface impatiently, rippling them one after another, on a loop. Use when the command mentions drum your fingers, tap your fingers, finger drumming, or impatient tapping.
category: gesture
disable-model-invocation: true
subskills: [move-hand-and-fingers, move-arm]
---

# Drum Fingers

Rest a hand on a surface and ripple the fingers tapping one after another. Loops.

## How
- Hand on the surface: RightUpperArm:[62,0,-22], RightForearm:[0,0,65].
- Ripple: tap index, middle, ring, pinky in turn. loop:true.

## Example
- "drum your fingers" -> {"durationMs":1400,"say":"Hmmph.","sequence":{"loop":true,"frames":[{"t":0,"pose":{"RightUpperArm":[62,0,-22],"RightForearm":[0,0,65],"RightIndex1":[50,0,0]}},{"t":0.33,"pose":{"RightIndex1":[20,0,0],"RightMiddle1":[50,0,0]}},{"t":0.66,"pose":{"RightMiddle1":[20,0,0],"RightRing1":[50,0,0]}},{"t":1,"pose":{"RightRing1":[20,0,0],"RightPinky1":[50,0,0]}}]}}
