---
name: vault-onto
description: Vaults the character energetically up onto a surface to stand on it. Use when the user says vault onto the table, leap up onto that, or jump up and stand on a surface.
category: locomotion
disable-model-invocation: true
subskills: [walk, move-leg, balance-and-posture]
---

# vault-onto

Vault up: `posture:"standOn"` + `moveTo:{"target":"<standable surface>"}`. Snappier than a climb; the engine still grounds the feet on top.

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "vault onto the table" -> {"durationMs":2000,"posture":"standOn","moveTo":{"target":"tableTop"},"say":"Hup!"}
