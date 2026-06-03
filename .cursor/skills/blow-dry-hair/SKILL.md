---
name: blow-dry-hair
description: Mimes blow-drying the hair, holding a dryer up near the head and moving it around while the other hand fluffs, on a loop. Use when the command mentions blow dry, hair dryer, dry your hair, or use a blow dryer.
category: action
disable-model-invocation: true
subskills: [move-arm, bend-elbow]
---

# Blow-Dry Hair

Hold a dryer up beside the head and sweep it around while the free hand fluffs the hair.

## How
- Dryer up: RightUpperArm:[55,0,0], RightForearm:[0,0,120] + grip.
- Free hand fluffs at the head: LeftUpperArm:[40,0,30], LeftForearm:[0,0,-140]. loop:true.

## Example
- "blow dry your hair" -> {"durationMs":2200,"say":"Almost done.","sequence":{"loop":true,"frames":[{"t":0,"pose":{"RightIndex1":[45,0,0],"RightMiddle1":[45,0,0],"RightRing1":[45,0,0],"RightPinky1":[45,0,0],"RightThumb1":[40,0,40],"RightUpperArm":[55,0,10],"RightForearm":[0,0,120],"LeftUpperArm":[40,0,30],"LeftForearm":[0,0,-140]}},{"t":0.5,"pose":{"RightUpperArm":[55,0,-15],"RightForearm":[0,0,130],"LeftForearm":[0,0,-120]}},{"t":1,"pose":{"RightUpperArm":[55,0,10],"RightForearm":[0,0,120],"LeftForearm":[0,0,-140]}}]}}
