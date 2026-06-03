---
name: camel-pose
description: Arches the character into the yoga camel pose: kneeling and leaning back with the hands toward the heels. Use when the user says camel pose, ustrasana, kneel and arch back, or backbend on your knees.
category: posture
disable-model-invocation: true
subskills: [move-torso, move-arm, balance-and-posture]
---

# camel-pose

Camel: `posture:"kneel"` tall, then a back-bend leaning the torso back (`Spine`/`Chest` negative X), head back, arms reaching back toward the heels.

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "do camel pose" -> {"durationMs":1600,"posture":"kneel","pose":{"Spine":[-30,0,0],"Chest":[-20,0,0],"Head":[-20,0,0],"LeftUpperArm":[-40,0,70],"RightUpperArm":[-40,0,-70]},"say":"Big backbend."}
