---
name: recovery-position
description: Places the character in the first-aid recovery position on its side, top knee bent forward. Use when the user says recovery position, put them on their side safely, or first-aid side position.
category: action
disable-model-invocation: true
subskills: [move-torso, move-leg, balance-and-posture]
---

# recovery-position

Recovery position: `posture:"lieSide"` with the top leg drawn forward (knee bent) and the upper arm forward for support.

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "get in the recovery position" -> {"durationMs":1500,"posture":"lieSide","pose":{"RightUpLeg":[90,0,0],"RightLeg":[90,0,0],"RightUpperArm":[70,0,-20]},"say":"Safe on my side."}
