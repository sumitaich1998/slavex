---
name: kneel-and-bow
description: Kneels the character and bows the torso forward in respect. Use when the user says kneel and bow, bow on your knees, or take a knee and bow your head.
category: action
disable-model-invocation: true
subskills: [move-torso, balance-and-posture]
---

# kneel-and-bow

Kneeling bow: `posture:"kneel"` with a moderate forward fold of the torso and head (`Spine`/`Chest`/`Head` +X) — less deep than a full kowtow.

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "kneel and bow" -> {"durationMs":1300,"posture":"kneel","pose":{"Spine":[35,0,0],"Chest":[25,0,0],"Head":[15,0,0]},"say":"With respect."}
