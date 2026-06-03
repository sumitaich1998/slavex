---
name: sad-slump
description: Slumps in a sad, dejected posture with shoulders dropped, head hung, and the body sagging. Use when the command mentions sad, dejected, disappointed, slump, mope, or down in the dumps.
category: emotive
disable-model-invocation: true
subskills: [move-torso, move-head-and-neck]
---
# Sad Slump

A dejected posture: round the upper back, hang the head, droop the shoulders, and
sink a little.

## How
- Hunch: `Spine:[20,0,0]`,`Chest:[15,0,0]`; head down (`Neck:[22,0,0]`,
  `Head:[15,0,0]`).
- Droop the shoulders forward/down (`LeftShoulder:[0,0,80]`,
  `RightShoulder:[0,0,-80]`) with the arms hanging slightly forward
  (`LeftUpperArm:[10,0,90]`,`RightUpperArm:[10,0,-90]`).
- Sink slightly: `root.y:-0.05`. Held `pose`.

## Example
- "look sad" -> `{"durationMs":1500,"say":"*sigh*","pose":{"Spine":[20,0,0],"Chest":[15,0,0],"Neck":[22,0,0],"Head":[15,0,0],"LeftShoulder":[0,0,80],"RightShoulder":[0,0,-80],"LeftUpperArm":[10,0,90],"RightUpperArm":[10,0,-90]},"root":{"y":-0.05}}`
