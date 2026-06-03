---
name: apply-makeup
description: Mimes applying makeup, dabbing small strokes at the cheeks and eyes while looking into a mirror. Use when the command mentions put on makeup, apply makeup, do your makeup, blush, or powder your face.
category: action
disable-model-invocation: true
subskills: [move-arm, move-head-and-neck]
---

# Apply Makeup

Hold a brush up to the face and dab small strokes at the cheeks, head tilted.

## How
- Brush to face: RightUpperArm:[70,0,-15], RightForearm:[0,0,135].
- Dab: tiny forearm taps; tilt the head a little. loop:2.

## Example
- "put on your makeup" -> {"durationMs":1800,"say":"Just a touch.","sequence":{"loop":2,"frames":[{"t":0,"pose":{"RightUpperArm":[70,0,-15],"RightForearm":[0,0,135],"Head":[0,0,8]}},{"t":0.5,"pose":{"RightForearm":[0,0,145]}},{"t":1,"pose":{"RightForearm":[0,0,135]}}]}}
