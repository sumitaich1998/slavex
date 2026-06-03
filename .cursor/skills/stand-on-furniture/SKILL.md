---
name: stand-on-furniture
description: Walks the character to a nearby surface and stands on top of it (generic). Use when the user says stand on the furniture, get up on something, climb up and stand on that, or stand up high on a surface.
category: furniture
disable-model-invocation: true
subskills: [walk, balance-and-posture]
---

# stand-on-furniture

Stand ON something (generic): `posture:"standOn"` + `moveTo:{"target":"<any standable surface from state.surfaces, kind 'stand'>"}`. Choose whichever surface fits the request; the engine lifts the feet onto its top.

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "go stand on something" -> {"durationMs":2300,"posture":"standOn","moveTo":{"target":"tableTop"},"say":"Up I go."}
