---
name: death-drop
description: Performs a vogue death drop, falling dramatically backward to the floor with one leg tucked and an arm flung out. Use when the command mentions death drop, dip, vogue drop, or fall to the floor dramatically.
category: dance
disable-model-invocation: true
subskills: [move-torso, move-leg, move-arm, balance-and-posture]
---
# death-drop

The dramatic vogue finale: from a standing pose, drop sharply back to the floor landing on the back with one knee tucked and an arm thrown overhead. Uses `posture:lieBack` so the engine grounds the landing (don't set `root.y`). A non-looping `sequence`.

## How
- `posture:"lieBack"`. Start standing-ish with arms framed (`RightUpperArm:[0,0,90]`,`LeftUpperArm:[0,0,-90]`).
- Drop back: arch (`Spine:[-20,0,0]`), one knee tucks (`RightUpLeg:[90,0,0]`,`RightLeg:[120,0,0]`).
- Land sprawled: one leg extended (`LeftUpLeg:[10,0,0]`), arms flung (`LeftUpperArm:[0,0,-150]`,`RightUpperArm:[40,0,90]`), head turned (`Head:[0,30,0]`).

## Example
- "do a death drop" -> `{"durationMs":1400,"say":"Drop!","posture":"lieBack","sequence":{"loop":false,"frames":[{"t":0,"pose":{"RightUpperArm":[0,0,90],"LeftUpperArm":[0,0,-90]}},{"t":0.5,"pose":{"Spine":[-20,0,0],"RightUpLeg":[90,0,0],"RightLeg":[120,0,0],"RightUpperArm":[0,0,120]}},{"t":1,"pose":{"LeftUpLeg":[10,0,0],"RightUpLeg":[90,0,0],"RightLeg":[120,0,0],"LeftUpperArm":[0,0,-150],"RightUpperArm":[40,0,90],"Spine":[-10,0,0],"Head":[0,30,0]}}]}}`
