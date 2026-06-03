---
name: wave-dance
description: Performs a body wave, rippling a wave from the head down through the chest and spine with the arms out. Use when the command mentions body wave, do the wave, or ripple your body.
category: dance
disable-model-invocation: true
subskills: [move-torso, move-arm, move-head-and-neck]
---
# wave-dance

A smooth ripple that travels down the body: it starts at the head/chest, rolls through the spine, and flows out through the arms. Loop.

## How
- Initiate: head/chest forward (`Head:[-15,0,0]`,`Chest:[-10,0,0]`).
- Roll through: pitch flows down (`Head:[10,0,0]`,`Neck:[10,0,0]`,`Chest:[10,0,0]`,`Spine:[10,0,0]`), forearms ripple (`*Forearm:[0,0,∓40]`).
- Settle and repeat. Loop.

## Example
- "do a body wave" -> `{"durationMs":2200,"say":"Ride the wave.","sequence":{"loop":true,"frames":[{"t":0,"pose":{"LeftUpperArm":[0,0,0],"RightUpperArm":[0,0,0],"Head":[-15,0,0],"Chest":[-10,0,0]}},{"t":0.33,"pose":{"Head":[10,0,0],"Neck":[10,0,0],"Chest":[10,0,0],"Spine":[10,0,0],"LeftForearm":[0,0,-40],"RightForearm":[0,0,40]}},{"t":0.66,"pose":{"Head":[0,0,0],"Chest":[0,0,0],"Spine":[-5,0,0],"LeftUpperArm":[0,0,-10],"RightUpperArm":[0,0,10]}},{"t":1,"pose":{"Head":[-15,0,0],"Chest":[-10,0,0],"Spine":[0,0,0],"LeftForearm":[0,0,0],"RightForearm":[0,0,0]}}]}}`
