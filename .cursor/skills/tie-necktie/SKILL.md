---
name: tie-necktie
description: Mimes tying a necktie, looping and knotting it at the throat then snugging it up. Use when the command mentions tie a tie, knot your tie, fix your tie, or do up your necktie.
category: action
disable-model-invocation: true
subskills: [move-arm, move-hand-and-fingers, move-head-and-neck]
---

# Tie a Necktie

Work both hands at the throat to loop and knot a tie, then snug the knot up to the collar.

## How
- Hands at the throat: both forearms folded high (LeftForearm:[0,0,-140], RightForearm:[0,0,140]).
- Knot then snug: small loop wiggles, then a tug up with the chin lifted. loop:false.

## Example
- "tie your tie" -> {"durationMs":2000,"say":"Looking sharp.","sequence":{"loop":false,"frames":[{"t":0,"pose":{"LeftUpperArm":[40,0,28],"LeftForearm":[0,0,-140],"RightUpperArm":[40,0,-28],"RightForearm":[0,0,140],"LeftHand":[0,0,15],"RightHand":[0,0,-15]}},{"t":0.5,"pose":{"LeftHand":[0,0,-15],"RightHand":[0,0,15]}},{"t":1,"pose":{"Neck":[-10,0,0],"Head":[-8,0,0],"LeftForearm":[0,0,-150],"RightForearm":[0,0,150]}}]}}
