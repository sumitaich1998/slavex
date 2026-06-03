---
name: get-off-the-couch
description: Stands the character up off the couch. Use when the user says get off the couch, get up from the sofa, stand up from the couch, or off the couch.
category: furniture
disable-model-invocation: true
subskills: [sit-and-stand, move-leg, balance-and-posture]
---

# get-off-the-couch

Get up off the couch: `posture:"stand"`; the engine grounds the feet on the floor and lifts the body from the seat.

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "get off the couch" -> {"durationMs":1200,"posture":"stand","say":"Up off the couch."}
