---
name: wave-arms-dance
description: Raises both arms overhead and sways them side to side like waving at a concert, on a loop. Use when the command mentions wave your arms, hands in the air, wave side to side, or concert sway.
category: dance
disable-model-invocation: true
subskills: [move-arm, move-torso]
---
# Wave Arms Dance

Both arms up overhead, swaying the whole upper body left and right so the raised
arms wave like at a concert. Loops.

## How
- Hold the arms up: `LeftUpperArm:[0,0,-80]`, `RightUpperArm:[0,0,80]`.
- Sway with `Spine`/`Chest` Z (±12 / ±8) so the arms swing together.
- `loop:true`. Add wrist flicks via `move-hand-and-fingers` for extra flair.

## Example
- "wave your arms in the air" -> `{"durationMs":2800,"say":"Wave 'em up!","sequence":{"loop":true,"frames":[{"t":0,"pose":{"LeftUpperArm":[0,0,-80],"RightUpperArm":[0,0,80],"Spine":[0,0,12],"Chest":[0,0,8]}},{"t":0.5,"pose":{"LeftUpperArm":[0,0,-80],"RightUpperArm":[0,0,80],"Spine":[0,0,-12],"Chest":[0,0,-8]}},{"t":1,"pose":{"LeftUpperArm":[0,0,-80],"RightUpperArm":[0,0,80],"Spine":[0,0,12],"Chest":[0,0,8]}}]}}`
