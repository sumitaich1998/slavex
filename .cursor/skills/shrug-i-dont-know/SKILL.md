---
name: shrug-i-dont-know
description: Shrugs with raised shoulders and open upturned palms and a head tilt to say "I don't know". Use when the command mentions shrug, I dont know, who knows, beats me, or a clueless gesture.
category: emotive
disable-model-invocation: true
subskills: [move-arm, move-head-and-neck]
---
# Shrug "I Don't Know"

The classic shrug: hike the shoulders up, turn the forearms out with palms up, and
tilt the head.

## How
- Shoulders up: `LeftShoulder:[0,0,105]`, `RightShoulder:[0,0,-105]` (rest is
  ±90; more magnitude lifts them).
- Open palms: `LeftUpperArm:[0,0,55]`,`LeftForearm:[0,0,-45]`,
  `RightUpperArm:[0,0,-55]`,`RightForearm:[0,0,45]` (arms out low, turned up).
- Head tilt: `Head:[0,0,12]`. Held `pose`.

## Example
- "give a shrug" -> `{"durationMs":1200,"say":"I dunno.","pose":{"LeftShoulder":[0,0,105],"RightShoulder":[0,0,-105],"LeftUpperArm":[0,0,55],"LeftForearm":[0,0,-45],"RightUpperArm":[0,0,-55],"RightForearm":[0,0,45],"Head":[0,0,12]}}`
