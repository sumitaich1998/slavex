---
name: water-plants
description: Mimes watering plants, tipping a watering can forward over a plant. Use when the command mentions water the plants, water the flowers, watering can, or water the garden.
category: action
disable-model-invocation: true
subskills: [move-arm, rotate-wrist]
---

# Water the Plants

Hold a watering can out and tip it forward to pour over a plant, then right it.

## How
- Can out: RightUpperArm:[75,0,-10], RightForearm:[0,0,40] + grip; steady with the left.
- Tip: twist the wrist forward (RightHand:[40,0,0]) to pour. loop:false.

## Example
- "water the plants" -> {"durationMs":1800,"say":"Here you go, little guy.","sequence":{"loop":false,"frames":[{"t":0,"pose":{"RightIndex1":[45,0,0],"RightMiddle1":[45,0,0],"RightRing1":[45,0,0],"RightPinky1":[45,0,0],"RightThumb1":[40,0,40],"RightUpperArm":[75,0,-10],"RightForearm":[0,0,40],"LeftUpperArm":[60,0,25],"LeftForearm":[0,0,-50]}},{"t":0.5,"pose":{"RightHand":[40,0,0]}},{"t":1,"pose":{"RightHand":[0,0,0]}}]}}
