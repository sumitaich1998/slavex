---
name: basketball-shot
description: Mimes a basketball jump shot, dipping into a crouch with the ball then jumping and extending the arms up with a wrist flick. Use when the command mentions basketball shot, shoot a basket, jump shot, take a three, or shoot hoops.
category: sport
disable-model-invocation: true
subskills: [move-arm, bend-elbow, bend-knees]
---
# Basketball Shot

A jump shot: load in a crouch with the ball at the shoulder, then jump (raise
`root.y`) while extending both arms overhead and flicking the wrist.

## How
- Load: knees bent (`*UpLeg:[40,0,0]`,`*Leg:[50,0,0]`), ball up at the right
  shoulder (`RightUpperArm:[90,0,-20]`,`RightForearm:[0,0,120]`, left guides),
  `root.y:-0.2`.
- Release: legs straighten, arms up (`RightUpperArm:[0,0,90]`,
  `LeftUpperArm:[0,0,-90]`), wrist flick `RightHand:[30,0,0]`, jump `root.y:0.25`.
- Land at `root.y:0`.

## Example
- "shoot a basket" -> `{"durationMs":1400,"say":"For three!","sequence":{"loop":false,"frames":[{"t":0,"pose":{"LeftUpLeg":[40,0,0],"LeftLeg":[50,0,0],"RightUpLeg":[40,0,0],"RightLeg":[50,0,0],"RightUpperArm":[90,0,-20],"RightForearm":[0,0,120],"LeftUpperArm":[90,0,20],"LeftForearm":[0,0,-110]},"root":{"y":-0.2}},{"t":0.5,"pose":{"LeftUpLeg":[0,0,180],"LeftLeg":[0,0,0],"RightUpLeg":[0,0,180],"RightLeg":[0,0,0],"RightUpperArm":[0,0,90],"RightForearm":[0,0,0],"RightHand":[30,0,0],"LeftUpperArm":[0,0,-90]},"root":{"y":0.25}},{"t":1,"pose":{"LeftUpperArm":[0,0,90],"RightUpperArm":[0,0,-90],"RightHand":[0,0,0]},"root":{"y":0}}]}}`
