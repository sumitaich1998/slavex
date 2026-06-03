---
name: present-the-room
description: Sweeps both arms out wide to present or show off a whole space. Use when the command mentions show off the room, present the room, ta-da, behold, gesture around the room, or here it is.
category: gesture
disable-model-invocation: true
subskills: [move-arm, move-torso]
---

# Present the Room

Sweep both open arms outward from the chest to present a whole space, palms up.

## How
- Start at the chest, then sweep wide: both UpperArm out to ~[70,0,±35], palms up; slight back lean.
- A flourish, then hold. loop:false.

## Example
- "show off the room" -> {"durationMs":1500,"say":"Ta-da! Behold.","sequence":{"loop":false,"frames":[{"t":0,"pose":{"LeftUpperArm":[50,0,30],"LeftForearm":[0,0,-80],"RightUpperArm":[50,0,-30],"RightForearm":[0,0,80]}},{"t":1,"pose":{"LeftUpperArm":[70,0,35],"LeftForearm":[0,0,-15],"RightUpperArm":[70,0,-35],"RightForearm":[0,0,15],"LeftHand":[0,80,0],"RightHand":[0,-80,0],"Chest":[-6,0,0]}}]}}
