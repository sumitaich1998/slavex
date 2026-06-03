---
name: clap
description: Claps the hands together in front of the chest repeatedly, applauding. Use when the command mentions clap, applaud, clapping, give a round of applause, or bravo.
category: emotive
disable-model-invocation: true
subskills: [move-arm, bend-elbow, move-hand-and-fingers]
---
# Clap

Applause: hold both hands up in front of the chest and bring the palms together and
apart, repeating.

## How
- Apart: `LeftUpperArm:[70,0,10]`,`LeftForearm:[0,0,-70]`,
  `RightUpperArm:[70,0,-10]`,`RightForearm:[0,0,70]`.
- Together (clap): fold the forearms in (`LeftForearm:[0,0,-100]`,
  `RightForearm:[0,0,100]`) so the hands meet at center.
- `loop:3`.

## Example
- "clap your hands" -> `{"durationMs":2000,"say":"*clap clap*","sequence":{"loop":3,"frames":[{"t":0,"pose":{"LeftUpperArm":[70,0,10],"LeftForearm":[0,0,-70],"RightUpperArm":[70,0,-10],"RightForearm":[0,0,70]}},{"t":0.5,"pose":{"LeftForearm":[0,0,-100],"RightForearm":[0,0,100]}},{"t":1,"pose":{"LeftForearm":[0,0,-70],"RightForearm":[0,0,70]}}]}}`
