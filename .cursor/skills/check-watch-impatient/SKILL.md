---
name: check-watch-impatient
description: Checks a wristwatch impatiently and slumps with a sigh. Use when the command mentions check your watch, what time is it, impatient waiting, or running late.
category: emotive
disable-model-invocation: true
subskills: [move-arm, move-head-and-neck, move-torso]
---
# check-watch-impatient

Lift the wrist, peer down at the watch, then slump with an exasperated sigh. A non-looping `sequence`.

## How
- Raise the wrist and look: `LeftUpperArm:[30,0,20]`,`LeftForearm:[0,0,-130]`, head down (`Head:[20,-10,0]`).
- Sigh & slump: shoulders drop, `Spine:[10,0,0]`, head up (`Head:[10,0,0]`), arms back to rest.

## Example
- "check your watch impatiently" -> `{"durationMs":2000,"say":"Ugh, they're late.","sequence":{"loop":false,"frames":[{"t":0,"pose":{"LeftUpperArm":[0,0,40],"LeftForearm":[0,0,-120],"RightUpperArm":[0,0,30],"RightForearm":[0,0,-90]}},{"t":0.4,"pose":{"LeftUpperArm":[30,0,20],"LeftForearm":[0,0,-130],"Head":[20,-10,0]}},{"t":0.7,"pose":{"Head":[20,-10,0],"RightUpperArm":[0,0,-40],"RightForearm":[0,0,40]}},{"t":1,"pose":{"Spine":[10,0,0],"Head":[10,0,0],"LeftUpperArm":[0,0,90],"RightUpperArm":[0,0,-90],"LeftForearm":[0,0,0]}}]}}`
