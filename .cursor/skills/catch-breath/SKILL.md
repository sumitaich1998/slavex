---
name: catch-breath
description: Catches the breath after exertion, bent over with the hands on the knees, chest heaving. Use when the command mentions catch your breath, out of breath, exhausted, winded, or panting.
category: emotive
disable-model-invocation: true
subskills: [move-torso, move-arm, balance-and-posture]
---
# catch-breath

Hunch forward with the hands braced on the knees and let the back heave with heavy breaths. Loop with a slow rise/fall of the spine.

## How
- Braced: `Spine:[50,0,0]`,`Chest:[15,0,0]`, head hanging (`Head:[-10,0,0]`), hands on knees (`*UpperArm:[90,0,±10]`, forearms folded), knees soft (`*UpLeg:[25,0,0]`).
- Breathe: heave the spine/chest a little (`Spine` ~`±5`, `Head` ~`±5`). Loop.

## Example
- "catch your breath" -> `{"durationMs":2200,"say":"*pant* ...give me a sec.","sequence":{"loop":true,"frames":[{"t":0,"pose":{"Spine":[50,0,0],"Chest":[15,0,0],"Head":[-10,0,0],"LeftUpperArm":[90,0,10],"RightUpperArm":[90,0,-10],"LeftForearm":[0,0,-40],"RightForearm":[0,0,40],"LeftUpLeg":[25,0,0],"RightUpLeg":[25,0,0]}},{"t":0.5,"pose":{"Spine":[45,0,0],"Chest":[18,0,0],"Head":[-15,0,0]}},{"t":1,"pose":{"Spine":[50,0,0],"Chest":[15,0,0],"Head":[-10,0,0]}}]}}`
