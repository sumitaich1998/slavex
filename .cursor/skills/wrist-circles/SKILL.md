---
name: wrist-circles
description: Circles both wrists with the arms held out front, a joint warm-up. Use when the command mentions wrist circles, wrist rolls, loosen the wrists, or warm up your wrists.
category: exercise
disable-model-invocation: true
subskills: [move-arm, move-hand-and-fingers]
---
# wrist-circles

Hold both arms straight out in front and draw circles with the hands at the wrist — a quick mobility warm-up. Loop the `Hand` rotation around its axes.

## How
- Arms forward: `*UpperArm:[90,0,0]`, forearms straight.
- Cycle the hands: `Hand:[20,0,0]` → `[0,20,0]` → `[-20,0,0]` → `[0,-20,0]` → repeat (both hands together). Loop.

## Example
- "do wrist circles" -> `{"durationMs":2000,"say":"Loosen the wrists.","sequence":{"loop":true,"frames":[{"t":0,"pose":{"LeftUpperArm":[90,0,0],"RightUpperArm":[90,0,0],"LeftHand":[20,0,0],"RightHand":[20,0,0]}},{"t":0.25,"pose":{"LeftHand":[0,20,0],"RightHand":[0,20,0]}},{"t":0.5,"pose":{"LeftHand":[-20,0,0],"RightHand":[-20,0,0]}},{"t":0.75,"pose":{"LeftHand":[0,-20,0],"RightHand":[0,-20,0]}},{"t":1,"pose":{"LeftHand":[20,0,0],"RightHand":[20,0,0]}}]}}`
