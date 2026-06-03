---
name: shrug-big
description: An exaggerated full-body shrug with both shoulders thrown way up and palms wide, held long. Use when the command mentions big shrug, huge shrug, how should I know, who knows, exaggerated shrug, or what do you want from me.
category: gesture
disable-model-invocation: true
subskills: [move-arm, move-head-and-neck]
---

# Shrug Big

Throw both shoulders way up, palms turned out wide, head tucked — an oversized I-have-no-idea.

## How
- Shoulders up hard: LeftShoulder:[0,0,60], RightShoulder:[0,0,-60].
- Arms out, palms up: LeftUpperArm:[25,0,45], RightUpperArm:[25,0,-45], forearms turned out; head tuck. Held.

## Example
- "give a big shrug" -> {"durationMs":1200,"say":"How should I know?!","pose":{"LeftShoulder":[0,0,60],"RightShoulder":[0,0,-60],"LeftUpperArm":[25,0,45],"RightUpperArm":[25,0,-45],"LeftForearm":[0,0,-95],"RightForearm":[0,0,95],"LeftHand":[0,80,0],"RightHand":[0,-80,0],"Neck":[6,0,0],"Head":[0,0,12]}}
