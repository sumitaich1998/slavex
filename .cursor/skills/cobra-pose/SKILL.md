---
name: cobra-pose
description: Lifts the character into the yoga cobra pose: lying face down and pushing the chest up with the arms, back arched. Use when the user says cobra pose, bhujangasana, or lie on your belly and lift your chest.
category: posture
disable-model-invocation: true
subskills: [move-torso, move-arm, balance-and-posture]
---

# cobra-pose

Cobra: `posture:"lieFront"` with the arms pressing the chest up (`*UpperArm`/`*Forearm`) and the back extended (`Spine`/`Chest` negative X), head up.

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "do cobra pose" -> {"durationMs":1500,"posture":"lieFront","pose":{"LeftUpperArm":[80,0,30],"RightUpperArm":[80,0,-30],"LeftForearm":[0,0,-30],"RightForearm":[0,0,30],"Spine":[-30,0,0],"Chest":[-20,0,0],"Head":[-15,0,0]},"say":"Sss."}
