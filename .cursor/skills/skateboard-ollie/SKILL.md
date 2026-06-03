---
name: skateboard-ollie
description: Mimes a skateboard ollie, crouching in a skater stance then popping up and tucking the knees before landing. Use when the command mentions ollie, skateboard jump, kickflip, or pop an ollie.
category: sport
disable-model-invocation: true
subskills: [move-leg, bend-knees, balance-and-posture]
---
# skateboard-ollie

From a wide sideways skater stance, crouch, pop straight up, tuck the knees and level the board in the air, then land soft. A non-looping `sequence`.

## How
- Stance & crouch: feet apart (`LeftUpLeg:[40,0,150]`,`RightUpLeg:[40,0,-150]`,`*Leg:[60,0,0]`), `Spine:[15,0,0]`, `root.y:-0.25`.
- Pop & tuck: knees pull up (`*UpLeg:[60,0,±150]`,`*Leg:[70,0,0]`), on toes, `root.y:0.3`.
- Land: soften back to the stance, `root.y:0`.

## Example
- "do an ollie" -> `{"durationMs":1400,"say":"Ollie!","sequence":{"loop":false,"frames":[{"t":0,"pose":{"LeftUpLeg":[40,0,150],"LeftLeg":[60,0,0],"RightUpLeg":[40,0,-150],"RightLeg":[60,0,0],"Spine":[15,0,0]},"root":{"y":-0.25}},{"t":0.5,"pose":{"LeftUpLeg":[60,0,150],"LeftLeg":[70,0,0],"RightUpLeg":[60,0,-150],"RightLeg":[70,0,0],"LeftFoot":[70,0,0],"RightFoot":[70,0,0]},"root":{"y":0.3}},{"t":1,"pose":{"LeftUpLeg":[30,0,150],"RightUpLeg":[30,0,-150],"LeftLeg":[45,0,0],"RightLeg":[45,0,0],"Spine":[10,0,0]},"root":{"y":0}}]}}`
