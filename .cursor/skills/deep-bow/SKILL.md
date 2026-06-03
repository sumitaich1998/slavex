---
name: deep-bow
description: Performs a deep, formal bow folding far forward with a slight knee give for balance. Use when the command mentions deep bow, low bow, formal bow, bow deeply, humble or reverent bow, or a big theatrical bow.
category: gesture
disable-model-invocation: true
subskills: [move-torso]
---

# Deep Bow

A deep, formal bow — the torso folds well past 45 degrees with a small knee give
so the center of mass stays over the feet.

## How
- Deep torso hinge: `Spine:[48,0,0]`, `Chest:[34,0,0]`, `Neck:[18,0,0]`, `Head:[12,0,0]`.
- Counter-balance the forward mass with a slight hip/knee give:
  `LeftUpLeg:[12,0,180]`, `RightUpLeg:[12,0,180]`, `LeftLeg:[12,0,0]`, `RightLeg:[12,0,0]`.
- Hold; keep both feet planted (see `balance-and-posture`).

## Example
- "bow deeply" -> {"durationMs":1300,"say":"I am most honored.","pose":{"Spine":[48,0,0],"Chest":[34,0,0],"Neck":[18,0,0],"Head":[12,0,0],"LeftUpLeg":[12,0,180],"RightUpLeg":[12,0,180],"LeftLeg":[12,0,0],"RightLeg":[12,0,0]}}
