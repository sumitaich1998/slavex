---
name: whisk-bowl
description: Mimes whisking in a bowl, holding the bowl and whipping the wrist quickly in circles, on a loop. Use when the command mentions whisk, beat eggs, whip it, whisk the batter, or mix in a bowl.
category: action
disable-model-invocation: true
subskills: [rotate-wrist, move-arm]
---

# Whisk a Bowl

Cradle a bowl in one arm and whip the other wrist rapidly. Loops fast.

## How
- Bowl: LeftUpperArm:[55,0,28], LeftForearm:[0,0,-95].
- Whisk: RightForearm:[0,0,85], fast wrist Z swings. loop:true.

## Example
- "whisk the bowl" -> {"durationMs":1600,"say":"Whisking.","sequence":{"loop":true,"frames":[{"t":0,"pose":{"LeftUpperArm":[55,0,28],"LeftForearm":[0,0,-95],"RightUpperArm":[58,0,-22],"RightForearm":[0,0,85],"RightHand":[0,0,20]}},{"t":0.5,"pose":{"RightHand":[0,0,-20]}},{"t":1,"pose":{"RightHand":[0,0,20]}}]}}
