---
name: cover-mouth
description: Brings a hand to the mouth in a surprised gasp. Use when the command mentions cover your mouth, hand over mouth, gasp, "oh my", shocked, stifle a laugh, or covering the mouth in surprise.
category: gesture
disable-model-invocation: true
subskills: [move-arm, bend-elbow]
---

# Cover Mouth

A hand comes up flat over the mouth — a gasp of surprise.

## How (right hand; mirror to Left by negating the Z values)
- Bring the hand to the mouth: `RightUpperArm:[50,0,30]`, `RightForearm:[0,0,140]`,
  hand flat with fingers extended.
- Tip the head back slightly for the gasp (`Head:[-5,0,0]`).

## Example
- "cover your mouth" -> {"durationMs":700,"say":"Oh my!","pose":{"RightUpperArm":[50,0,30],"RightForearm":[0,0,140],"RightHand":[0,0,0],"RightIndex1":[0,0,0],"RightMiddle1":[0,0,0],"RightRing1":[0,0,0],"RightPinky1":[0,0,0],"Head":[-5,0,0]}}
