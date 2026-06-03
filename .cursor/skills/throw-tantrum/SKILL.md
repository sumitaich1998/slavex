---
name: throw-tantrum
description: Throws a tantrum, flailing the fists, stomping the feet, and shaking the head in a fit. Use when the command mentions tantrum, throw a fit, stomp and flail, or temper tantrum.
category: emotive
disable-model-invocation: true
subskills: [move-arm, move-leg, move-head-and-neck]
---
# throw-tantrum

A full meltdown: flail both bent arms, stomp the feet in alternation, and shake the head side to side. Loop.

## How
- Flail fists (`*UpperArm:[0,0,∓40]`, forearms folded hard) and stomp one foot (`RightUpLeg:[40,0,180]`,`RightLeg:[50,0,0]`), head shaking (`Head` Y `±15`), small `root.y` jiggle.
- Swap the flail/stomp side. Loop.

## Example
- "throw a tantrum" -> `{"durationMs":1800,"say":"No no no! Not fair!","sequence":{"loop":true,"frames":[{"t":0,"pose":{"LeftUpperArm":[0,0,-40],"LeftForearm":[0,0,-120],"RightUpperArm":[0,0,40],"RightForearm":[0,0,120],"RightUpLeg":[40,0,180],"RightLeg":[50,0,0],"Head":[10,-15,0],"Spine":[10,0,0]},"root":{"y":0.04}},{"t":0.5,"pose":{"LeftUpperArm":[0,0,60],"RightUpperArm":[0,0,-60],"RightUpLeg":[0,0,180],"RightLeg":[0,0,0],"LeftUpLeg":[40,0,180],"LeftLeg":[50,0,0],"Head":[10,15,0]},"root":{"y":0}},{"t":1,"pose":{"LeftUpperArm":[0,0,-40],"LeftForearm":[0,0,-120],"RightUpperArm":[0,0,40],"RightForearm":[0,0,120],"RightUpLeg":[40,0,180],"RightLeg":[50,0,0],"Head":[10,-15,0]},"root":{"y":0.04}}]}}`
