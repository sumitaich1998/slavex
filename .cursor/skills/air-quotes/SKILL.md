---
name: air-quotes
description: Raises both hands and bends the index and middle fingers twice to make air quotes. Use when the command mentions air quotes, finger quotes, "so-called", scare quotes, quote unquote, or making quotation marks with the fingers.
category: gesture
disable-model-invocation: true
subskills: [move-arm, move-hand-and-fingers]
---

# Air Quotes

Both hands up at head height; the index and middle fingers flex twice like
quotation marks.

## How
- Hands up by the head: `RightUpperArm:[40,0,45]`, `LeftUpperArm:[40,0,-45]`,
  `RightForearm:[0,0,100]`, `LeftForearm:[0,0,-100]`.
- Index + middle extended, ring/pinky/thumb curled.
- Quote by curling the upper segments of index+middle (`*Index2/3`, `*Middle2/3`
  to ~`45`) and releasing, looped twice.

## Example
- "do air quotes" -> {"durationMs":1400,"say":"so-called.","sequence":{"loop":2,"frames":[{"t":0,"pose":{"RightUpperArm":[40,0,45],"LeftUpperArm":[40,0,-45],"RightForearm":[0,0,100],"LeftForearm":[0,0,-100],"RightIndex1":[0,0,0],"RightMiddle1":[0,0,0],"RightRing1":[80,0,0],"RightPinky1":[80,0,0],"RightThumb1":[55,0,40],"LeftIndex1":[0,0,0],"LeftMiddle1":[0,0,0],"LeftRing1":[80,0,0],"LeftPinky1":[80,0,0],"LeftThumb1":[55,0,-40]}},{"t":0.5,"pose":{"RightIndex2":[50,0,0],"RightIndex3":[40,0,0],"RightMiddle2":[50,0,0],"RightMiddle3":[40,0,0],"LeftIndex2":[50,0,0],"LeftIndex3":[40,0,0],"LeftMiddle2":[50,0,0],"LeftMiddle3":[40,0,0]}},{"t":1,"pose":{"RightIndex2":[0,0,0],"RightIndex3":[0,0,0],"RightMiddle2":[0,0,0],"RightMiddle3":[0,0,0],"LeftIndex2":[0,0,0],"LeftIndex3":[0,0,0],"LeftMiddle2":[0,0,0],"LeftMiddle3":[0,0,0]}}]}}
