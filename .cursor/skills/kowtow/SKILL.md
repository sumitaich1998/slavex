---
name: kowtow
description: Kneels the character and bows the forehead toward the floor in a deep kowtow. Use when the user says kowtow, bow to the ground on your knees, prostrate, or deep kneeling bow.
category: action
disable-model-invocation: true
subskills: [move-torso, move-arm, balance-and-posture]
---

# kowtow

Kowtow: `posture:"kneel"` with a deep forward fold of the torso (`Spine`/`Chest` large +X) and arms reaching forward on the floor.

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "kowtow" -> {"durationMs":1400,"posture":"kneel","pose":{"Spine":[60,0,0],"Chest":[40,0,0],"LeftUpperArm":[90,0,0],"RightUpperArm":[90,0,0],"Head":[20,0,0]},"say":"Deep respect."}
