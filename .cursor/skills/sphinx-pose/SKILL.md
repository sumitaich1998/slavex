---
name: sphinx-pose
description: Lies the character face down propped up on the forearms (yoga sphinx pose). Use when the user says sphinx pose, lie on your belly propped on elbows, prop up on your forearms, or sphinx.
category: posture
disable-model-invocation: true
subskills: [move-arm, move-leg, balance-and-posture]
---

# sphinx-pose

Sphinx: `posture:"lieFront"` with the forearms propping the chest up (`*UpperArm` forward, `*Forearm` folded) and a gentle back extension (`Spine`/`Chest` negative X).

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "get into sphinx pose" -> {"durationMs":1400,"posture":"lieFront","pose":{"LeftUpperArm":[90,0,20],"LeftForearm":[0,0,-120],"RightUpperArm":[90,0,-20],"RightForearm":[0,0,120],"Spine":[-15,0,0],"Chest":[-10,0,0]},"say":"Sphinx."}
