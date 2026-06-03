---
name: lie-spread-eagle
description: Lies the character on its back with arms and legs spread wide like a starfish. Use when the user says spread eagle, starfish on the floor, lie with arms and legs out, or sprawl out on your back.
category: posture
disable-model-invocation: true
subskills: [move-arm, move-leg, balance-and-posture]
---

# lie-spread-eagle

Starfish/spread-eagle on the back: `posture:"lieBack"` with arms out to the sides (T, `*UpperArm` z=0) and legs spread (`*UpLeg` z away from 180).

## Recipes / Worked Actions (minified JSON — uses the posture/surfaces contract)
- "lie spread eagle" -> {"durationMs":1500,"posture":"lieBack","pose":{"LeftUpperArm":[0,0,0],"RightUpperArm":[0,0,0],"LeftUpLeg":[0,0,150],"RightUpLeg":[0,0,-150]},"say":"Starfish!"}
