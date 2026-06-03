---
name: bow-to-each-side
description: Bows to the left, the center, and the right in turn to acknowledge an audience all around. Use when the command mentions bow to each side, bow all around, or greet the audience on all sides. (For a single bow use bow or take-a-bow.)
category: emotive
disable-model-invocation: true
subskills: [move-torso, move-head-and-neck, move-arm]
---
# bow-to-each-side

A gracious round of bows: bow toward the left, straighten and bow to the center, then bow to the right — turning the torso and head to each. A non-looping `sequence`.

## How
- Bow left: `Spine:[30,-30,0]`,`Chest:[15,-15,0]`,`Head:[20,-30,0]`, arms out a touch (`*UpperArm:[40,0,±70]`).
- Bow center: `Spine:[35,0,0]`,`Head:[25,0,0]`.
- Bow right: `Spine:[30,30,0]`,`Head:[20,30,0]`.

## Example
- "bow to each side" -> `{"durationMs":3000,"say":"Thank you, thank you.","sequence":{"loop":false,"frames":[{"t":0,"pose":{"Spine":[30,-30,0],"Chest":[15,-15,0],"Head":[20,-30,0],"LeftUpperArm":[40,0,70],"RightUpperArm":[40,0,-70]}},{"t":0.5,"pose":{"Spine":[35,0,0],"Chest":[18,0,0],"Head":[25,0,0]}},{"t":1,"pose":{"Spine":[30,30,0],"Chest":[15,15,0],"Head":[20,30,0]}}]}}`
