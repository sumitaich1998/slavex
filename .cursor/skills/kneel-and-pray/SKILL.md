---
name: kneel-and-pray
description: Kneels the character down and presses the palms together in prayer. Use when the user says kneel and pray, pray on your knees, get on your knees to pray, or kneel in prayer.
category: posture
disable-model-invocation: true
subskills: [move-arm, balance-and-posture]
---

# kneel-and-pray

Kneeling prayer: `posture:"kneel"` with the palms pressed together at the chest (`*UpperArm` in + folded `*Forearm`).

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "kneel down and pray" -> {"durationMs":1300,"posture":"kneel","pose":{"LeftUpperArm":[15,0,40],"LeftForearm":[0,0,-120],"RightUpperArm":[15,0,-40],"RightForearm":[0,0,120]},"say":"Amen."}
