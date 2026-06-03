---
name: blow-nose
description: Blows the nose into a tissue held in both hands at the face, head dipping. Use when the command mentions blow your nose, tissue, honk, sneeze into a tissue, or wipe your nose.
category: gesture
disable-model-invocation: true
subskills: [move-arm, move-head-and-neck]
---

# Blow Nose

Bring a tissue up to the nose in both hands, dip the head, and give a honk.

## How
- Tissue to the nose: both forearms folded high to the face; head dips.
- Honk: a small squeeze and head dip. loop:false.

## Example
- "blow your nose" -> {"durationMs":1500,"say":"Honk!","sequence":{"loop":false,"frames":[{"t":0,"pose":{"LeftUpperArm":[55,0,20],"LeftForearm":[0,0,-130],"RightUpperArm":[55,0,-20],"RightForearm":[0,0,130],"Neck":[8,0,0],"Head":[10,0,0]}},{"t":0.5,"pose":{"LeftForearm":[0,0,-140],"RightForearm":[0,0,140],"Neck":[14,0,0],"Head":[14,0,0]}},{"t":1,"pose":{"Neck":[0,0,0],"Head":[0,0,0]}}]}}
