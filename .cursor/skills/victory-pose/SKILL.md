---
name: victory-pose
description: Holds a triumphant victory pose with both fists raised in a high V and the chin lifted. Use when the command mentions victory, winner, champion, I won, or strike a victory pose.
category: emotive
disable-model-invocation: true
subskills: [move-arm, move-torso]
---
# Victory Pose

A held winner's pose: both arms up and out in a strong V with clenched fists and
the chin proudly lifted.

## How
- Arms up in a V: `LeftUpperArm:[0,0,-65]`, `RightUpperArm:[0,0,65]` (up and out).
- Clenched fists: curl the four fingers on each hand (`*Index1/*Middle1/*Ring1/
  *Pinky1:[80,0,0]`).
- Chin up / chest proud: `Neck:[-8,0,0]`,`Head:[-8,0,0]`,`Chest:[-6,0,0]`. Held
  `pose`.

## Example
- "strike a victory pose" -> `{"durationMs":1200,"say":"Victory!","pose":{"LeftUpperArm":[0,0,-65],"RightUpperArm":[0,0,65],"LeftIndex1":[80,0,0],"LeftMiddle1":[80,0,0],"LeftRing1":[80,0,0],"LeftPinky1":[80,0,0],"RightIndex1":[80,0,0],"RightMiddle1":[80,0,0],"RightRing1":[80,0,0],"RightPinky1":[80,0,0],"Neck":[-8,0,0],"Head":[-8,0,0],"Chest":[-6,0,0]}}`
