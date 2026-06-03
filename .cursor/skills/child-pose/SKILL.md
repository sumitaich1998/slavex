---
name: child-pose
description: Folds the character into the yoga child pose: kneeling with the torso folded forward and arms stretched out on the floor. Use when the user says child pose, childs pose, balasana, or rest pose on your knees.
category: posture
disable-model-invocation: true
subskills: [move-torso, move-arm, balance-and-posture]
---

# child-pose

Child pose: `posture:"kneel"` with the torso folded forward over the thighs (`Spine`/`Chest` +X) and the arms extended forward on the floor (`*UpperArm` forward).

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "get into child pose" -> {"durationMs":1500,"posture":"kneel","pose":{"Spine":[60,0,0],"Chest":[40,0,0],"LeftUpperArm":[90,0,0],"RightUpperArm":[90,0,0],"Head":[15,0,0]},"say":"Resting."}
