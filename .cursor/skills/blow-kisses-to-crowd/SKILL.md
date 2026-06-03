---
name: blow-kisses-to-crowd
description: Blows kisses to the crowd, touching the hand to the lips and flinging it out to several directions. Use when the command mentions blow kisses, blow kisses to the crowd, throw kisses, or greet fans. (For a single kiss use blow-kiss.)
category: emotive
disable-model-invocation: true
subskills: [move-arm, move-head-and-neck]
---
# blow-kisses-to-crowd

Work the crowd: touch the hand to the lips and fling a kiss out one way, then the other, head turning to each side. A non-looping `sequence`.

## How
- Kiss to the right: right hand to the lips (`RightUpperArm:[100,0,-30]`,`RightForearm:[0,0,120]`), head right (`Head:[0,-20,0]`), then fling out (`RightUpperArm:[20,0,-40]`,`RightForearm:[0,0,0]`).
- Kiss to the left: mirror with the left hand, head left.

## Example
- "blow kisses to the crowd" -> `{"durationMs":2400,"say":"Mwah! Love you all!","sequence":{"loop":false,"frames":[{"t":0,"pose":{"RightUpperArm":[100,0,-30],"RightForearm":[0,0,120],"Head":[0,-20,0]}},{"t":0.33,"pose":{"RightUpperArm":[20,0,-40],"RightForearm":[0,0,0],"Head":[0,-20,0]}},{"t":0.66,"pose":{"LeftUpperArm":[100,0,30],"LeftForearm":[0,0,-120],"Head":[0,20,0]}},{"t":1,"pose":{"LeftUpperArm":[20,0,40],"LeftForearm":[0,0,0],"RightUpperArm":[0,0,-90],"Head":[0,0,0]}}]}}`
