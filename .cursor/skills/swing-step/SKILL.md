---
name: swing-step
description: Dances a bouncy swing/jive basic, a rock step with a springy up-and-down bounce and pumping arms. Use when the command mentions swing dance, jive, lindy hop, or east coast swing.
category: dance
disable-model-invocation: true
subskills: [move-leg, move-arm, move-torso]
---
# swing-step

A springy swing basic: rock back and recover with a constant bouncy `root.y` and the arms pumping like holding a partner. Loop.

## How
- Bounce on a small `root.y` (~0.05) each beat; rock the weight between the legs (`*UpLeg` X ~15–25) with a slight torso sway (`Spine` Z `±6`).
- Arms bent and pumping (`*UpperArm:[30,0,±70]`, forearms folded). Loop.

## Example
- "do a swing dance" -> `{"durationMs":2000,"say":"Swing it!","sequence":{"loop":true,"frames":[{"t":0,"pose":{"LeftUpLeg":[20,0,180],"RightUpLeg":[15,0,180],"LeftUpperArm":[30,0,70],"RightUpperArm":[30,0,-70],"LeftForearm":[0,0,-90],"RightForearm":[0,0,90]},"root":{"y":0.05}},{"t":0.5,"pose":{"LeftUpLeg":[15,0,180],"RightUpLeg":[25,0,180],"Spine":[0,0,-6]},"root":{"y":0}},{"t":1,"pose":{"LeftUpLeg":[20,0,180],"RightUpLeg":[15,0,180],"Spine":[0,0,6]},"root":{"y":0.05}}]}}`
