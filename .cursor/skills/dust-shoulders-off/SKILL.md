---
name: dust-shoulders-off
description: Brushes each shoulder off with the opposite hand in a cool, dismissive swagger. Use when the command mentions dust your shoulders off, brush it off, too easy, or shoulder brush.
category: emotive
disable-model-invocation: true
subskills: [move-arm, move-torso, move-head-and-neck]
---
# dust-shoulders-off

The cool brush-off: sweep the right hand across the left shoulder, then the left hand across the right, with a smug tilt of the head. A non-looping `sequence`.

## How
- Brush left shoulder: `RightUpperArm:[40,0,40]`,`RightForearm:[0,0,-130]`, head away (`Head:[0,-20,0]`,`Spine:[0,-8,0]`).
- Brush right shoulder: `LeftUpperArm:[40,0,-40]`,`LeftForearm:[0,0,130]`, head the other way.
- Settle with a smug look.

## Example
- "dust your shoulders off" -> `{"durationMs":2000,"say":"Too easy.","sequence":{"loop":false,"frames":[{"t":0,"pose":{"Head":[0,10,0]}},{"t":0.4,"pose":{"RightUpperArm":[40,0,40],"RightForearm":[0,0,-130],"Head":[0,-20,0],"Spine":[0,-8,0]}},{"t":0.7,"pose":{"LeftUpperArm":[40,0,-40],"LeftForearm":[0,0,130],"RightUpperArm":[0,0,-90],"RightForearm":[0,0,0],"Head":[0,20,0],"Spine":[0,8,0]}},{"t":1,"pose":{"LeftUpperArm":[0,0,90],"Head":[0,5,0],"Spine":[0,0,0]}}]}}`
