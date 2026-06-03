---
name: twist
description: Does the twist dance, rotating the torso back and forth with a knee bounce and bent arms, on a loop. Use when the command mentions the twist, do the twist, twist dance, or twisting to the music.
category: dance
disable-model-invocation: true
subskills: [move-torso, move-leg]
---
# Twist

The Chubby-Checker twist: rotate the torso left and right with the knees bouncing
and the bent arms swinging in counterpoint. Loops.

## How
- Twist with `Spine` Y (±25) and `Chest` Y (±15).
- Keep the elbows bent and arms out a little; bounce the knees (`*Leg` ~15) with a
  small `root.y` dip.
- Alternate the twist each half-cycle. `loop:true`.

## Example
- "do the twist" -> `{"durationMs":2800,"say":"Do the twist!","sequence":{"loop":true,"frames":[{"t":0,"pose":{"Spine":[0,25,0],"Chest":[0,15,0],"LeftUpperArm":[30,0,40],"LeftForearm":[0,0,-80],"RightUpperArm":[30,0,-40],"RightForearm":[0,0,80],"LeftLeg":[15,0,0],"RightLeg":[15,0,0]},"root":{"y":-0.05}},{"t":0.5,"pose":{"Spine":[0,-25,0],"Chest":[0,-15,0]},"root":{"y":-0.08}},{"t":1,"pose":{"Spine":[0,25,0],"Chest":[0,15,0]},"root":{"y":-0.05}}]}}`
