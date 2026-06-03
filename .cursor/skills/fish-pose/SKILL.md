---
name: fish-pose
description: Arches the character into the yoga fish pose: lying on the back with the chest lifted and the crown of the head toward the floor. Use when the user says fish pose, matsyasana, or arch your chest lying on your back.
category: posture
disable-model-invocation: true
subskills: [move-torso, move-head-and-neck, balance-and-posture]
---

# fish-pose

Fish pose: `posture:"lieBack"` with a chest-lifting back extension (`Spine`/`Chest` negative X) and the head tipped back (`Head` negative X).

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "do fish pose" -> {"durationMs":1500,"posture":"lieBack","pose":{"Spine":[-20,0,0],"Chest":[-15,0,0],"Head":[-25,0,0]},"say":"Chest open."}
