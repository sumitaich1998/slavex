---
name: knock-on-door
description: Mimes knocking on a door, raising a fist in front and rapping it forward a couple of times. Use when the command mentions knock, knock on the door, rap on the door, or knock knock.
category: action
disable-model-invocation: true
subskills: [move-arm, bend-elbow, move-hand-and-fingers]
---
# Knock on Door

Raise a curled fist in front of the face/door and rap it forward and back a couple
of times.

## How
- Fist up: `RightUpperArm:[90,0,0]`,`RightForearm:[0,0,80]`, fingers curled into a
  fist (`RightIndex1/RightMiddle1/RightRing1/RightPinky1:[80,0,0]`).
- Knock: bring the forearm in (`RightForearm:[0,0,55]`) and back (`[0,0,80]`).
- `loop:2` for a double knock.

## Example
- "knock on the door" -> `{"durationMs":1400,"say":"Knock knock!","sequence":{"loop":2,"frames":[{"t":0,"pose":{"RightUpperArm":[90,0,0],"RightForearm":[0,0,80],"RightIndex1":[80,0,0],"RightMiddle1":[80,0,0],"RightRing1":[80,0,0],"RightPinky1":[80,0,0]}},{"t":0.5,"pose":{"RightForearm":[0,0,55]}},{"t":1,"pose":{"RightForearm":[0,0,80]}}]}}`
