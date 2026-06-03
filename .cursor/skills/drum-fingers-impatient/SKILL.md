---
name: drum-fingers-impatient
description: Drums the fingers on an invisible surface impatiently while looking bored. Use when the command mentions drum your fingers, tap your fingers, finger drumming, or impatient fingers.
category: emotive
disable-model-invocation: true
subskills: [move-arm, move-hand-and-fingers]
---
# drum-fingers-impatient

Rest a forearm on an unseen surface and ripple the fingers one after another (index→pinky) in an impatient drum roll, looking bored. Loop.

## How
- Arm resting forward: `RightUpperArm:[90,0,-10]`,`RightForearm:[0,0,30]`, bored slump (`Spine:[10,0,0]`,`Head:[15,0,0]`).
- Ripple the finger base joints (`RightIndex1`→`RightMiddle1`→`RightRing1`→`RightPinky1`), each curling (~70) then releasing (~20–40) in sequence. Loop.

## Example
- "drum your fingers" -> `{"durationMs":1800,"say":"Tick tock...","sequence":{"loop":true,"frames":[{"t":0,"pose":{"RightUpperArm":[90,0,-10],"RightForearm":[0,0,30],"RightIndex1":[70,0,0],"RightMiddle1":[40,0,0],"RightRing1":[40,0,0],"RightPinky1":[40,0,0],"Spine":[10,0,0],"Head":[15,0,0]}},{"t":0.33,"pose":{"RightIndex1":[20,0,0],"RightMiddle1":[70,0,0]}},{"t":0.66,"pose":{"RightMiddle1":[20,0,0],"RightRing1":[70,0,0],"RightPinky1":[60,0,0]}},{"t":1,"pose":{"RightRing1":[40,0,0],"RightPinky1":[40,0,0],"RightIndex1":[70,0,0],"RightMiddle1":[40,0,0]}}]}}`
