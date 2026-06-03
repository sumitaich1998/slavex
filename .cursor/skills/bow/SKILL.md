---
name: bow
description: Bends forward from the waist with the head lowered in a respectful bow, then holds. Use when the command mentions bow, "take a bow", bow to the audience, respectful bow, greeting bow, or bowing to someone.
category: gesture
disable-model-invocation: true
subskills: [move-torso]
---

# Bow

A respectful bow: hinge the torso forward and drop the head together, then hold a
beat.

## How
- Fold the torso forward, split across both joints: `Spine:[28,0,0]`, `Chest:[22,0,0]`.
- Lower the head with it: `Neck:[14,0,0]`, `Head:[10,0,0]`.
- Keep both feet grounded; the arms can rest at the sides. Use a longer
  `durationMs` so the bow reads as deliberate.

## Example
- "take a bow" -> {"durationMs":1100,"say":"Thank you, thank you!","pose":{"Spine":[28,0,0],"Chest":[22,0,0],"Neck":[14,0,0],"Head":[10,0,0]}}
