---
name: comb-hair
description: Mimes combing or brushing the hair, stroking a hand from the forehead back over the head, on a loop. Use when the command mentions comb hair, brush your hair, fix your hair, or style your hair.
category: action
disable-model-invocation: true
subskills: [move-arm, bend-elbow]
---
# Comb Hair

Bring the right hand up to the forehead and stroke back over the top of the head,
repeating.

## How
- Front: `RightUpperArm:[60,0,60]`,`RightForearm:[0,0,140]` (hand at the
  forehead/top).
- Stroke back: raise/rotate the arm over the head (`RightUpperArm:[20,0,90]`,
  `RightForearm:[0,0,120]`).
- `loop:2`.

## Example
- "comb your hair" -> `{"durationMs":2200,"say":"Lookin' good.","sequence":{"loop":2,"frames":[{"t":0,"pose":{"RightUpperArm":[60,0,60],"RightForearm":[0,0,140]}},{"t":0.5,"pose":{"RightUpperArm":[20,0,90],"RightForearm":[0,0,120]}},{"t":1,"pose":{"RightUpperArm":[60,0,60],"RightForearm":[0,0,140]}}]}}`
