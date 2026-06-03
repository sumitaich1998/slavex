---
name: mime-trapped-in-box
description: Mimes being trapped in an invisible box, pressing flat palms against the unseen walls and ceiling. Use when the command mentions trapped in a box, invisible box, mime a box, or stuck in a box.
category: action
disable-model-invocation: true
subskills: [move-arm, move-hand-and-fingers]
---
# mime-trapped-in-box

The classic mime: press flat palms against the front wall, then feel along the side walls, then push up on the ceiling — selling the invisible box. A non-looping `sequence`.

## How
- Front wall: both arms forward, palms flat (`*UpperArm:[90,0,±10]`, hands neutral).
- Side walls: arms open out (`*UpperArm:[60,0,±80]`).
- Ceiling: push up (`*UpperArm:[120,0,0]`), head up (`Head:[20,0,0]`).
- Back to the front wall.

## Example
- "mime a box" -> `{"durationMs":2800,"say":"Help, I'm stuck!","sequence":{"loop":false,"frames":[{"t":0,"pose":{"LeftUpperArm":[90,0,10],"RightUpperArm":[90,0,-10],"LeftHand":[0,0,0],"RightHand":[0,0,0]}},{"t":0.33,"pose":{"LeftUpperArm":[60,0,80],"RightUpperArm":[60,0,-80],"LeftForearm":[0,0,-20],"RightForearm":[0,0,20]}},{"t":0.66,"pose":{"LeftUpperArm":[120,0,0],"RightUpperArm":[120,0,0],"Head":[20,0,0]}},{"t":1,"pose":{"LeftUpperArm":[90,0,10],"RightUpperArm":[90,0,-10],"Head":[0,0,0]}}]}}`
