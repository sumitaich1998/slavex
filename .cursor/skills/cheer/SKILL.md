---
name: cheer
description: Cheers enthusiastically, pumping both raised arms up and down with little hops, on a loop. Use when the command mentions cheer, cheering, root for, woohoo, or pump up the crowd.
category: emotive
disable-model-invocation: true
subskills: [move-arm, move-torso]
---
# Cheer

Continuous celebratory cheering: both arms raised, pumping up and down with little
hops. Loops.

## How
- Up: arms near vertical (`LeftUpperArm:[0,0,-85]`,`RightUpperArm:[0,0,85]`), small
  hop `root.y:0.05`.
- Down: arms half-lowered (`LeftUpperArm:[0,0,-30]`,`RightUpperArm:[0,0,30]`),
  `root.y:0`.
- `loop:true`. (For a single jump-up use `celebrate`; for a routine see
  `cheer-dance`.)

## Example
- "cheer for me" -> `{"durationMs":2200,"say":"Hooray!","sequence":{"loop":true,"frames":[{"t":0,"pose":{"LeftUpperArm":[0,0,-85],"RightUpperArm":[0,0,85]},"root":{"y":0.05}},{"t":0.5,"pose":{"LeftUpperArm":[0,0,-30],"RightUpperArm":[0,0,30]},"root":{"y":0}},{"t":1,"pose":{"LeftUpperArm":[0,0,-85],"RightUpperArm":[0,0,85]},"root":{"y":0.05}}]}}`
