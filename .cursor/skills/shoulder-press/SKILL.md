---
name: shoulder-press
description: Does an overhead shoulder press, pushing both arms from a racked position up to straight overhead and back, on a loop. Use when the command mentions shoulder press, overhead press, military press, or press the weights up.
category: exercise
disable-model-invocation: true
subskills: [move-arm, bend-elbow]
---
# Shoulder Press

Press from a "racked" position (arms bent up near the shoulders) to straight
overhead, then lower back. Loops.

## How
- Rack: `LeftUpperArm:[0,0,-10]`,`LeftForearm:[0,0,-100]`,
  `RightUpperArm:[0,0,10]`,`RightForearm:[0,0,100]` (hands up by the shoulders).
- Press up: arms straight overhead (`LeftUpperArm:[0,0,-90]`,
  `RightUpperArm:[0,0,90]`, forearms `0`).
- Lower back to the rack. `loop:true`.

## Example
- "do a shoulder press" -> `{"durationMs":2600,"say":"Press!","sequence":{"loop":true,"frames":[{"t":0,"pose":{"LeftUpperArm":[0,0,-10],"LeftForearm":[0,0,-100],"RightUpperArm":[0,0,10],"RightForearm":[0,0,100]}},{"t":0.5,"pose":{"LeftUpperArm":[0,0,-90],"LeftForearm":[0,0,0],"RightUpperArm":[0,0,90],"RightForearm":[0,0,0]}},{"t":1,"pose":{"LeftUpperArm":[0,0,-10],"LeftForearm":[0,0,-100],"RightUpperArm":[0,0,10],"RightForearm":[0,0,100]}}]}}`
