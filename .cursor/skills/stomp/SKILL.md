---
name: stomp
description: Stomps the feet heavily in place via a looping sequence that lifts one foot then plants it hard, alternating (no moveTo). Use when a command mentions stomp, stomping, stamp your feet, pound the floor, angry feet, or march stomping on the spot.
category: locomotion
disable-model-invocation: true
subskills: [move-leg, plant-foot]
---
# stomp
Heavy alternating foot stomps, on the spot. A short looping `sequence` that raises one foot and slams it back down (NO `moveTo`).

## How
- Use a `sequence` with `loop:true` (or a small count like `3`). Raise one foot by flexing hip+knee (`UpLeg:[40,0,0]`,`Leg:[60,0,0]`), then plant it back to rest (`UpLeg:[0,0,180]`,`Leg:[0,0,0]`); alternate sides.
- A heavier feel comes from a slightly longer `durationMs` ~700–900 per cycle. No `moveTo`.

## Example
- "stomp your feet" -> `{"durationMs":800,"say":"Stomp! Stomp!","sequence":{"loop":3,"frames":[{"t":0,"pose":{"LeftUpLeg":[40,0,0],"LeftLeg":[60,0,0],"RightUpLeg":[0,0,180],"RightLeg":[0,0,0]}},{"t":0.25,"pose":{"LeftUpLeg":[0,0,180],"LeftLeg":[0,0,0]}},{"t":0.5,"pose":{"RightUpLeg":[40,0,0],"RightLeg":[60,0,0]}},{"t":0.75,"pose":{"RightUpLeg":[0,0,180],"RightLeg":[0,0,0]}},{"t":1,"pose":{"LeftUpLeg":[0,0,180],"LeftLeg":[0,0,0],"RightUpLeg":[0,0,180],"RightLeg":[0,0,0]}}]}}`
