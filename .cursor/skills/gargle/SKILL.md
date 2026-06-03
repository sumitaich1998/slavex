---
name: gargle
description: Mimes gargling, tipping the head back and swishing with a hand near the throat, on a loop. Use when the command mentions gargle, rinse your mouth, swish, or mouthwash.
category: action
disable-model-invocation: true
subskills: [move-head-and-neck, move-arm]
---

# Gargle

Tip the head back and gargle, one hand resting at the throat. Loops, then done.

## How
- Head back: Neck:[-18,0,0], Head:[-20,0,0]; hand near throat (RightUpperArm:[45,0,-15], RightForearm:[0,0,120]).
- Swish: small head tilts. loop:2.

## Example
- "gargle some mouthwash" -> {"durationMs":1800,"say":"Aaahhh.","sequence":{"loop":2,"frames":[{"t":0,"pose":{"Neck":[-18,0,0],"Head":[-20,0,0],"RightUpperArm":[45,0,-15],"RightForearm":[0,0,120]}},{"t":0.5,"pose":{"Head":[-20,0,10]}},{"t":1,"pose":{"Head":[-20,0,-10]}}]}}
