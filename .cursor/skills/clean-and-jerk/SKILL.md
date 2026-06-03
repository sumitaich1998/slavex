---
name: clean-and-jerk
description: Mimes the Olympic clean and jerk, pulling the bar from the floor to the shoulders then dipping and driving it overhead. Use when the command mentions clean and jerk, olympic lift, snatch the bar overhead, or weightlifting lift.
category: sport
disable-model-invocation: true
subskills: [move-leg, move-arm, move-torso, balance-and-posture]
---
# clean-and-jerk

Two phases: clean the bar from the floor up to the front-rack at the shoulders, then dip and jerk it locked out overhead. A non-looping `sequence`.

## How
- Setup: deep hinge over the bar (`Spine:[60,0,0]`, knees bent, arms down `*UpperArm:[120,0,0]`), `root.y:-0.4`.
- Clean to rack: stand tall, elbows whip up to the shoulders (`*UpperArm:[40,0,±60]`, forearms folded), `root.y:0`.
- Dip & jerk: small knee dip then drive bar overhead (`*UpperArm:[0,0,∓90]`, forearms straight), `root.y:0`.

## Example
- "do a clean and jerk" -> `{"durationMs":2600,"say":"Up!","sequence":{"loop":false,"frames":[{"t":0,"pose":{"Spine":[60,0,0],"Chest":[15,0,0],"LeftUpLeg":[60,0,0],"LeftLeg":[80,0,0],"RightUpLeg":[60,0,0],"RightLeg":[80,0,0],"LeftUpperArm":[120,0,0],"RightUpperArm":[120,0,0]},"root":{"y":-0.4}},{"t":0.4,"pose":{"Spine":[0,0,0],"LeftUpLeg":[0,0,180],"RightUpLeg":[0,0,180],"LeftLeg":[0,0,0],"RightLeg":[0,0,0],"LeftUpperArm":[40,0,60],"LeftForearm":[0,0,-130],"RightUpperArm":[40,0,-60],"RightForearm":[0,0,130]},"root":{"y":0}},{"t":0.7,"pose":{"LeftUpLeg":[50,0,0],"LeftLeg":[70,0,0],"RightUpLeg":[50,0,0],"RightLeg":[70,0,0]},"root":{"y":-0.3}},{"t":1,"pose":{"LeftUpLeg":[0,0,180],"RightUpLeg":[0,0,180],"LeftLeg":[0,0,0],"RightLeg":[0,0,0],"LeftUpperArm":[0,0,-90],"RightUpperArm":[0,0,90],"LeftForearm":[0,0,0],"RightForearm":[0,0,0]},"root":{"y":0}}]}}`
