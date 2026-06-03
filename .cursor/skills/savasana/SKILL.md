---
name: savasana
description: Lies the character flat on its back in the yoga corpse pose (savasana), arms slightly out and palms up, fully relaxed. Use when the user says savasana, corpse pose, final relaxation, or yoga rest pose on the floor.
category: posture
disable-model-invocation: true
subskills: [move-arm, move-leg, balance-and-posture]
---

# savasana

Yoga corpse pose: `posture:"lieBack"`, legs relaxed apart, arms a little away from the body with palms up. Stillness is the point.

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "do savasana" -> {"durationMs":1800,"posture":"lieBack","pose":{"LeftUpperArm":[0,0,70],"RightUpperArm":[0,0,-70],"LeftUpLeg":[0,0,165],"RightUpLeg":[0,0,-165]},"say":"Be still."}
