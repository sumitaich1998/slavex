---
name: weigh-self
description: Steps onto a scale and looks down to check the weight, hands on the hips. Use when the command mentions weigh yourself, step on the scale, check your weight, or get on the scales.
category: action
disable-model-invocation: true
subskills: [move-head-and-neck]
---

# Weigh Self

Plant the feet as if stepping onto a scale, put the hands on the hips, and peer down at the number.

## How
- Hands on the hips: LeftUpperArm:[20,0,55], LeftForearm:[0,0,-95], RightUpperArm:[20,0,-55], RightForearm:[0,0,95].
- Look straight down at the scale (Neck/Head X positive). Held.

## Example
- "weigh yourself" -> {"durationMs":1500,"say":"Hmm, not bad.","pose":{"LeftUpperArm":[20,0,55],"LeftForearm":[0,0,-95],"RightUpperArm":[20,0,-55],"RightForearm":[0,0,95],"Neck":[22,0,0],"Head":[20,0,0]}}
