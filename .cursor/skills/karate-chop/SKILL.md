---
name: karate-chop
description: Mimes a karate knife-hand chop, raising the right hand high then chopping down across the body with a torso turn. Use when the command mentions karate chop, chop, knife hand, or karate strike with the hand.
category: sport
disable-model-invocation: true
subskills: [move-arm, move-torso]
---
# Karate Chop

Raise the right hand high, then chop down and across with a sharp torso rotation.

## How
- Raise: `RightUpperArm:[0,0,120]` (hand up/over), `RightForearm:[0,0,30]`, twist
  `Spine:[0,20,0]`.
- Chop: `RightUpperArm:[70,0,-20]` (down and across the front),
  `RightForearm:[0,0,10]`, untwist `Spine:[0,-15,0]`,`Chest:[0,-10,0]`.
- Settle. Sharp and quick.

## Example
- "do a karate chop" -> `{"durationMs":800,"say":"Hyah!","sequence":{"loop":false,"frames":[{"t":0,"pose":{"RightUpperArm":[0,0,120],"RightForearm":[0,0,30],"Spine":[0,20,0]}},{"t":0.5,"pose":{"RightUpperArm":[70,0,-20],"RightForearm":[0,0,10],"Spine":[0,-15,0],"Chest":[0,-10,0]}},{"t":1,"pose":{"RightUpperArm":[60,0,0],"RightForearm":[0,0,20]}}]}}`
