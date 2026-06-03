---
name: season-food
description: Mimes seasoning food, pinching salt and sprinkling it with a little rub of the fingers. Use when the command mentions season, add salt, sprinkle, season the food, salt it, or add a pinch.
category: action
disable-model-invocation: true
subskills: [move-arm, move-hand-and-fingers]
---

# Season the Food

Raise a pinching hand and sprinkle seasoning with a rub of the fingertips.

## How
- Hand up over the dish: RightUpperArm:[60,0,-20], RightForearm:[0,0,90].
- Pinch-rub: thumb to fingertips, small wrist shake. loop:2.

## Example
- "season the food" -> {"durationMs":1500,"say":"A little salt.","sequence":{"loop":2,"frames":[{"t":0,"pose":{"RightUpperArm":[60,0,-20],"RightForearm":[0,0,90],"RightThumb1":[50,0,40],"RightIndex1":[40,0,0],"RightMiddle1":[40,0,0]}},{"t":0.5,"pose":{"RightHand":[0,0,15],"RightIndex1":[20,0,0],"RightMiddle1":[20,0,0]}},{"t":1,"pose":{"RightHand":[0,0,-15],"RightIndex1":[40,0,0],"RightMiddle1":[40,0,0]}}]}}
