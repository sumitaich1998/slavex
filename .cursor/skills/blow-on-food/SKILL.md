---
name: blow-on-food
description: Mimes blowing on hot food, holding a spoon up near the mouth and blowing with the head dipped. Use when the command mentions blow on it, cool it down, too hot, blow on the soup, or blow on the spoon.
category: action
disable-model-invocation: true
subskills: [move-arm, move-head-and-neck]
---

# Blow on Food

Lift a spoon to the mouth, dip the head, and blow to cool it.

## How
- Spoon up: RightUpperArm:[50,0,-15], RightForearm:[0,0,130].
- Blow: head dips (Head:[12,0,0]); small puff hold. loop:false.

## Example
- "blow on the soup" -> {"durationMs":1500,"say":"Phew, hot.","sequence":{"loop":false,"frames":[{"t":0,"pose":{"RightUpperArm":[40,0,-20],"RightForearm":[0,0,100]}},{"t":0.5,"pose":{"RightUpperArm":[50,0,-15],"RightForearm":[0,0,130],"Neck":[8,0,0],"Head":[12,0,0]}},{"t":1,"pose":{"Neck":[0,0,0],"Head":[0,0,0]}}]}}
