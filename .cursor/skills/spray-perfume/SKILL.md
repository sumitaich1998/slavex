---
name: spray-perfume
description: Mimes spraying perfume, a quick spritz at the neck and wrist. Use when the command mentions perfume, cologne, spray perfume, spritz, or put on a scent.
category: action
disable-model-invocation: true
subskills: [move-arm, move-hand-and-fingers]
---

# Spray Perfume

Lift a bottle to the neck and give a quick spritz, then a dab at the wrist.

## How
- Bottle to neck: RightUpperArm:[55,0,-10], RightForearm:[0,0,120] + grip.
- Spritz: tap the index (the nozzle); turn the head slightly. loop:false.

## Example
- "spray some perfume" -> {"durationMs":1400,"say":"Mmm.","sequence":{"loop":false,"frames":[{"t":0,"pose":{"RightIndex1":[45,0,0],"RightMiddle1":[45,0,0],"RightRing1":[45,0,0],"RightPinky1":[45,0,0],"RightThumb1":[40,0,40],"RightUpperArm":[55,0,-10],"RightForearm":[0,0,120]}},{"t":0.5,"pose":{"RightIndex1":[55,0,0],"Neck":[0,-8,0],"Head":[0,-8,8]}},{"t":1,"pose":{"RightIndex1":[40,0,0],"Neck":[0,0,0],"Head":[0,0,0]}}]}}
