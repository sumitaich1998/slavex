---
name: pump-both-fists
description: Pumps both fists down sharply in celebration, on a loop. Use when the command mentions pump your fists, both fists, double fist pump, or pump it up. (For a single arm use fist-pump.)
category: emotive
disable-model-invocation: true
subskills: [move-arm, move-torso]
---
# pump-both-fists

Both fists up by the shoulders, then yanked down sharply together — a big two-armed celebration pump. Loop.

## How
- Up: both fists high (`LeftUpperArm:[0,0,-60]`,`LeftForearm:[0,0,-140]`,`RightUpperArm:[0,0,60]`,`RightForearm:[0,0,140]`).
- Pump down: elbows drive down (`*UpperArm:[20,0,±20]`, forearms a bit more open), small crunch (`Spine:[5,0,0]`). Loop.

## Example
- "pump both fists" -> `{"durationMs":1800,"say":"Yes! Yes!","sequence":{"loop":true,"frames":[{"t":0,"pose":{"LeftUpperArm":[0,0,-60],"LeftForearm":[0,0,-140],"RightUpperArm":[0,0,60],"RightForearm":[0,0,140]}},{"t":0.5,"pose":{"LeftUpperArm":[20,0,20],"LeftForearm":[0,0,-120],"RightUpperArm":[20,0,-20],"RightForearm":[0,0,120],"Spine":[5,0,0]}},{"t":1,"pose":{"LeftUpperArm":[0,0,-60],"LeftForearm":[0,0,-140],"RightUpperArm":[0,0,60],"RightForearm":[0,0,140]}}]}}`
