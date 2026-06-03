---
name: namaste-pray
description: Presses the palms together at the chest with a small bow, as in namaste or prayer. Use when the command mentions namaste, pray, prayer, praying hands, "palms together", "hands together", greeting with joined hands, or a respectful thank-you gesture.
category: gesture
disable-model-invocation: true
subskills: [move-arm, bend-elbow, move-torso]
---

# Namaste / Prayer Hands

Palms pressed together in front of the chest, with a slight head bow.

## How
- Bring both forearms up and inward so the hands meet at the chest midline:
  `LeftUpperArm:[35,0,45]`, `RightUpperArm:[35,0,-45]`,
  `LeftForearm:[0,0,-110]`, `RightForearm:[0,0,110]`.
- Fingers extended and together (palms flat), thumbs alongside.
- Add a small respectful bow: `Neck:[8,0,0]`, `Head:[8,0,0]`.

## Example
- "namaste" -> {"durationMs":1000,"say":"Namaste.","pose":{"LeftUpperArm":[35,0,45],"RightUpperArm":[35,0,-45],"LeftForearm":[0,0,-110],"RightForearm":[0,0,110],"Neck":[8,0,0],"Head":[8,0,0]}}
