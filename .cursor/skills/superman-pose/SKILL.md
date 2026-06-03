---
name: superman-pose
description: Lifts the character into a superman: lying face down with the arms and legs lifted off the floor. Use when the user says superman, superman pose, fly like superman, or lift your arms and legs lying down.
category: action
disable-model-invocation: true
subskills: [move-arm, move-leg, move-torso, balance-and-posture]
---

# superman-pose

Superman: `posture:"lieFront"` with the arms reaching forward overhead (`*UpperArm`) and the legs lifted (`*UpLeg` slight extension) and a gentle back extension (`Spine`).

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "do a superman" -> {"durationMs":1500,"posture":"lieFront","pose":{"LeftUpperArm":[0,0,-90],"RightUpperArm":[0,0,90],"LeftUpLeg":[-12,0,180],"RightUpLeg":[-12,0,180],"Spine":[-15,0,0],"Head":[-10,0,0]},"say":"Up, up and away!"}
