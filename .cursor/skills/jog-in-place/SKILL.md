---
name: jog-in-place
description: Jogs on the spot at an easy pace via a looping sequence of moderate alternating knee lifts (no moveTo). Use when a command mentions jog in place, jog on the spot, jogging on the spot, warm up jogging, or light jog without moving.
category: locomotion
disable-model-invocation: true
subskills: [move-leg, move-arm]
---
# jog-in-place
An easy jogging cadence that stays put — gentler than `run-in-place`. A looping `sequence` of alternating, moderate knee lifts (NO `moveTo`).

## How
- Use a `sequence` with `loop:true`. Alternate moderate knee raises (`UpLeg:[55,0,0]`,`Leg:[80,0,0]`) with the other leg at rest.
- Relaxed bent arms (`RightForearm:[0,0,75]`, `LeftForearm:[0,0,-75]`).
- `durationMs` ~800–1000 per cycle. No `moveTo`.

## Example
- "jog in place" -> `{"durationMs":900,"say":"Warming up.","sequence":{"loop":true,"frames":[{"t":0,"pose":{"LeftUpLeg":[55,0,0],"LeftLeg":[80,0,0],"RightUpLeg":[0,0,180],"RightLeg":[0,0,0],"RightForearm":[0,0,75],"LeftForearm":[0,0,-75]}},{"t":0.5,"pose":{"RightUpLeg":[55,0,0],"RightLeg":[80,0,0],"LeftUpLeg":[0,0,180],"LeftLeg":[0,0,0],"RightForearm":[0,0,75],"LeftForearm":[0,0,-75]}},{"t":1,"pose":{"LeftUpLeg":[55,0,0],"LeftLeg":[80,0,0],"RightUpLeg":[0,0,180],"RightLeg":[0,0,0]}}]}}`
