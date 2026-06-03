---
name: hand-on-heart
description: Places the right hand flat over the heart with a small head bow, for sincerity or a pledge. Use when the command mentions hand on heart, hand over heart, pledge, "I promise", "cross my heart", sincerely, or pledging allegiance.
category: gesture
disable-model-invocation: true
subskills: [move-arm, bend-elbow]
---

# Hand on Heart

The right hand rests flat over the heart (left chest), with a small respectful
head dip.

## How
- Bring the hand across to the chest: `RightUpperArm:[55,0,-30]`,
  `RightForearm:[0,0,100]`, hand flat with fingers extended together.
- Add a small head bow: `Neck:[6,0,0]`, `Head:[6,0,0]`.

## Example
- "put your hand on your heart" -> {"durationMs":900,"say":"From the bottom of my heart.","pose":{"RightUpperArm":[55,0,-30],"RightForearm":[0,0,100],"RightHand":[0,0,0],"RightIndex1":[0,0,0],"RightMiddle1":[0,0,0],"RightRing1":[0,0,0],"RightPinky1":[0,0,0],"Neck":[6,0,0],"Head":[6,0,0]}}
