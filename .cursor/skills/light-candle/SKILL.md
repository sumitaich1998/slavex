---
name: light-candle
description: Mimes lighting a candle, striking a match and holding the flame to the wick. Use when the command mentions light a candle, strike a match, light it, or light the candles.
category: action
disable-model-invocation: true
subskills: [move-arm, move-hand-and-fingers]
---

# Light a Candle

Strike a match with a quick flick, then hold it steady to a candle wick.

## How
- Strike: right hand low, quick flick across (RightHand Z snap).
- Hold to wick: both hands meet forward, steady. loop:false.

## Example
- "light the candle" -> {"durationMs":1700,"say":"There.","sequence":{"loop":false,"frames":[{"t":0,"pose":{"RightIndex1":[45,0,0],"RightMiddle1":[45,0,0],"RightRing1":[45,0,0],"RightPinky1":[45,0,0],"RightThumb1":[40,0,40],"RightUpperArm":[55,0,-20],"RightForearm":[0,0,70],"RightHand":[0,0,25]}},{"t":0.4,"pose":{"RightHand":[0,0,-25]}},{"t":1,"pose":{"RightUpperArm":[65,0,-10],"RightForearm":[0,0,55],"RightHand":[0,0,0],"LeftUpperArm":[60,0,20],"LeftForearm":[0,0,-55]}}]}}
