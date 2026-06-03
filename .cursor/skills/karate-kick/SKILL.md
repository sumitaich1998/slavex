---
name: karate-kick
description: Mimes a karate front snap kick, chambering the right knee then snapping the leg out high and re-chambering. Use when the command mentions karate kick, front kick, snap kick, or martial arts kick.
category: sport
disable-model-invocation: true
subskills: [move-leg, shift-weight, balance-and-posture]
---
# Karate Kick

A front snap kick: lift and fold the knee (chamber), snap the lower leg out high,
then re-chamber. Keep guard hands up and the support foot planted.

## How
- Chamber: `RightUpLeg:[80,0,0]`,`RightLeg:[110,0,0]` (knee up, leg folded), lean
  back `Spine:[-12,0,0]`, hands in guard.
- Snap: `RightUpLeg:[100,0,0]`,`RightLeg:[10,0,0]` (extends high forward).
- Re-chamber. `loop:false`.

## Example
- "do a karate kick" -> `{"durationMs":900,"say":"Kiai!","sequence":{"loop":false,"frames":[{"t":0,"pose":{"RightUpLeg":[80,0,0],"RightLeg":[110,0,0],"Spine":[-12,0,0],"LeftUpperArm":[60,0,30],"LeftForearm":[0,0,-110],"RightUpperArm":[60,0,-30],"RightForearm":[0,0,110]}},{"t":0.5,"pose":{"RightUpLeg":[100,0,0],"RightLeg":[10,0,0]}},{"t":1,"pose":{"RightUpLeg":[80,0,0],"RightLeg":[110,0,0],"Spine":[0,0,0]}}]}}`
