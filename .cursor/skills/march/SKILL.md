---
name: march
description: Marches across the room with a stiff, crisp parade cadence by TRAVELING via moveTo while the engine drives the step cycle. Use when a command mentions march, march to/over, parade, marching forward, soldier walk, or military march that goes somewhere. (For marching on the spot, use walk's in-place march.)
category: locomotion
disable-model-invocation: true
subskills: [walk, move-leg]
---
# march
A crisp, upright parade march that TRAVELS to a destination. This is the moving march; marching on the spot is handled by `walk`'s in-place exception.

## How
- TRAVEL uses top-level `moveTo` (never an in-place leg sequence for the moving version). Use a named `target` or a point ahead computed from `state.position`+`state.faceDeg` (0=+Z, 90=+X), `d`~2.5–3.
- `durationMs` ~2200–2600.
- Base `pose` for a proud carriage: chest lifted (`Chest:[-4,0,0]`), head up (`Neck:[-3,0,0]`). The engine overlays a brisk, even step cycle.

## Example
- "march to the door" -> `{"durationMs":2400,"moveTo":{"target":"diningTable"},"pose":{"Chest":[-4,0,0],"Neck":[-3,0,0]},"say":"Left, right, left!"}`
- "march forward" (at x:0,z:0,faceDeg:0) -> `{"durationMs":2400,"moveTo":{"x":0,"z":3},"pose":{"Chest":[-4,0,0]},"say":"Hut, two, three, four!"}`
