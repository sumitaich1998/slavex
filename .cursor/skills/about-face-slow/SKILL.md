---
name: about-face-slow
description: Performs a slow, deliberate 180-degree about-face in place by setting root.faceDeg, taking its time. Use when a command mentions about-face, slow turn around, turn around slowly, or deliberately face the other way.
category: locomotion
disable-model-invocation: true
subskills: [turn-and-face]
---

# about-face-slow

A measured 180 turn. Set `root.faceDeg` to the current heading + 180 with a longer duration.

Composes: turn-and-face

## How
- Turn in place: top-level `root:{faceDeg: state.faceDeg + 180}`.
- Use a longer `durationMs` (~1400) so it reads as slow and deliberate.

## Example
- "about face slowly" -> `{"durationMs":1400,"root":{"faceDeg":180},"say":"About... face."}`

## Limits & posture
Keep ≥1 foot grounded except at a jump's airborne apex; stay inside human joint ranges and keep weight over the support — see `balance-and-posture`.
