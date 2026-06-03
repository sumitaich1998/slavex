---
name: jog-on-spot
description: Jogs in place with a light knee lift and bent-elbow arm pump, on a loop, without traveling. Use when the command mentions jog in place, jog on the spot, jogging on the spot, or run in place lightly.
category: exercise
disable-model-invocation: true
subskills: [move-leg, move-arm]
---
# Jog on the Spot

A light stationary jog: alternate small knee lifts with bent arms pumping. Loops
and stays in place — for actual travel use `walk`.

## How
- One knee up at a time (`RightUpLeg:[45,0,0]`,`RightLeg:[75,0,0]`), other leg at
  rest; bent elbows pumping in opposition (forearm folded forward).
- Small hop `root.y:0.04`; alternate sides each half-cycle.

## Example
- "jog in place" -> `{"durationMs":2600,"say":"Jogging in place.","sequence":{"loop":true,"frames":[{"t":0,"pose":{"RightUpLeg":[45,0,0],"RightLeg":[75,0,0],"LeftUpLeg":[0,0,180],"LeftLeg":[0,0,0],"LeftUpperArm":[40,0,30],"LeftForearm":[0,0,-100],"RightUpperArm":[30,0,-30],"RightForearm":[0,0,100]},"root":{"y":0.04}},{"t":0.5,"pose":{"LeftUpLeg":[45,0,0],"LeftLeg":[75,0,0],"RightUpLeg":[0,0,180],"RightLeg":[0,0,0],"RightUpperArm":[40,0,-30],"RightForearm":[0,0,100],"LeftUpperArm":[30,0,30],"LeftForearm":[0,0,-100]},"root":{"y":0.04}},{"t":1,"pose":{"RightUpLeg":[45,0,0],"RightLeg":[75,0,0],"LeftUpLeg":[0,0,180],"LeftLeg":[0,0,0]},"root":{"y":0.04}}]}}`
