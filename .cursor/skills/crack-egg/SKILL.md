---
name: crack-egg
description: Mimes cracking an egg, tapping it on an edge then pulling both halves apart over a bowl. Use when the command mentions crack an egg, crack eggs, break an egg, or whisk eggs.
category: action
disable-model-invocation: true
subskills: [move-arm, move-hand-and-fingers]
---

# Crack an Egg

Tap an egg on the bowl edge, then pull both hands apart to empty it.

## How
- Hands together low: both forearms folded in front holding the egg.
- Tap (dip the hands) then pull apart (open the forearms). loop:false.

## Example
- "crack an egg" -> {"durationMs":1500,"say":"One egg.","sequence":{"loop":false,"frames":[{"t":0,"pose":{"LeftUpperArm":[62,0,26],"LeftForearm":[0,0,-90],"RightUpperArm":[62,0,-26],"RightForearm":[0,0,90]}},{"t":0.45,"pose":{"LeftForearm":[0,0,-70],"RightForearm":[0,0,70]}},{"t":1,"pose":{"LeftUpperArm":[60,0,40],"LeftForearm":[0,0,-60],"RightUpperArm":[60,0,-40],"RightForearm":[0,0,60]}}]}}
