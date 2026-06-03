---
name: think-pose
description: Holds a thinking pose, resting the chin on one hand with the other arm supporting the elbow and the gaze drifting upward. Use when the command mentions think, thinking, ponder, hmm, contemplate, or the thinker pose.
category: emotive
disable-model-invocation: true
subskills: [move-arm, bend-elbow, move-head-and-neck]
---
# Think Pose

A contemplative pose: bring the right hand up to the chin, support that elbow with
the left hand, and let the gaze drift up and to the side.

## How
- Chin hand: `RightUpperArm:[60,0,-20]`,`RightForearm:[0,0,150]` (hand to chin).
- Support: `LeftUpperArm:[40,0,40]`,`LeftForearm:[0,0,-110]` (cradling the right
  elbow).
- Gaze up/side: `Neck:[-5,12,0]`,`Head:[-5,12,0]`. Held `pose`.

## Example
- "think about it" -> `{"durationMs":1500,"say":"Hmm...","pose":{"RightUpperArm":[60,0,-20],"RightForearm":[0,0,150],"LeftUpperArm":[40,0,40],"LeftForearm":[0,0,-110],"Neck":[-5,12,0],"Head":[-5,12,0]}}`
