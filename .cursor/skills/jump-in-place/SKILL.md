---
name: jump-in-place
description: Does repeated small jumps in place via a looping sequence of root.y arcs with no horizontal travel. Use when a command mentions jump in place, jump up and down, keep jumping, bounce on the spot, or little repeated jumps without moving.
category: locomotion
disable-model-invocation: true
subskills: [bend-knees, move-leg]
---
# jump-in-place
Repeated small hops straight up and down without going anywhere. Because only `root.y` changes (and it returns to 0 each cycle), this can safely `loop`.

## How
- Use a `sequence` with `loop:true` (or a count like `3`). Only animate `root.y` — leave `x`/`z`/`faceDeg` alone so it stays put. Returning `root.y` to `0` at the end of each cycle keeps the ABSOLUTE root values consistent across loops.
- Each cycle: small crouch (`root.y:-0.12`, knees bent), pop up (`root.y:~0.35`, legs to rest), land (`root.y:0`).
- `durationMs` per cycle ~600–800.

## Example
- "jump up and down" -> `{"durationMs":700,"say":"Hop hop hop!","sequence":{"loop":true,"frames":[{"t":0,"pose":{"LeftUpLeg":[35,0,0],"LeftLeg":[50,0,0],"RightUpLeg":[35,0,0],"RightLeg":[50,0,0]},"root":{"y":-0.12}},{"t":0.5,"pose":{"LeftUpLeg":[0,0,180],"LeftLeg":[0,0,0],"RightUpLeg":[0,0,180],"RightLeg":[0,0,0]},"root":{"y":0.35}},{"t":1,"pose":{"LeftUpLeg":[0,0,180],"LeftLeg":[0,0,0],"RightUpLeg":[0,0,180],"RightLeg":[0,0,0]},"root":{"y":0}}]}}`
