---
name: stand-on-chair
description: Walks the character to a chair and stands ON its seat. Use when the user says stand on the chair, get up on the chair, or stand on the dining chair / desk chair.
category: furniture
disable-model-invocation: true
subskills: [walk, balance-and-posture]
---

# stand-on-chair

Stand ON a chair: `posture:"standOn"` + `moveTo:{"target":"diningChair"}` (or `deskChair` — pick the chair seat from `state.surfaces`). The engine grounds the feet on the seat top; do NOT set `root.y`.

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "stand on the chair" -> {"durationMs":2300,"posture":"standOn","moveTo":{"target":"diningChair"},"say":"Up on the chair."}
