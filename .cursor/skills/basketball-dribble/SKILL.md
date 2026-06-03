---
name: basketball-dribble
description: Mimes dribbling a basketball, pumping the right hand down and up at the side with a slight knee bounce, on a loop. Use when the command mentions dribble, dribble a basketball, or bounce the ball.
category: sport
disable-model-invocation: true
subskills: [move-arm, bend-elbow]
---
# Basketball Dribble

Pat an imaginary ball at the side with the right hand, pushing down and letting it
come back up, with a low athletic bounce. Loops.

## How
- High: `RightUpperArm:[55,0,-20]`,`RightForearm:[0,0,40]` (hand mid-height),
  small dip `root.y:-0.05`.
- Push down: `RightUpperArm:[75,0,-10]`,`RightForearm:[0,0,15]` (hand low),
  `root.y:-0.12`.
- Soft knee bounce (`LeftLeg:[10,0,0]`); `loop:true`.

## Example
- "dribble the ball" -> `{"durationMs":2000,"say":"Dribbling.","sequence":{"loop":true,"frames":[{"t":0,"pose":{"RightUpperArm":[55,0,-20],"RightForearm":[0,0,40],"LeftUpLeg":[0,0,180],"LeftLeg":[10,0,0]},"root":{"y":-0.05}},{"t":0.5,"pose":{"RightUpperArm":[75,0,-10],"RightForearm":[0,0,15]},"root":{"y":-0.12}},{"t":1,"pose":{"RightUpperArm":[55,0,-20],"RightForearm":[0,0,40]},"root":{"y":-0.05}}]}}`
