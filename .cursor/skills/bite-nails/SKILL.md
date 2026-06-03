---
name: bite-nails
description: Bites the fingernails nervously, hand at the mouth, on a loop. Use when the command mentions bite your nails, nervous, anxious, nail biting, or worried fidgeting.
category: gesture
disable-model-invocation: true
subskills: [move-arm, move-hand-and-fingers]
---

# Bite Nails

Hold a hand up to the mouth and nibble at the fingernails nervously.

## How
- Hand to the mouth: RightUpperArm:[45,0,-20], RightForearm:[0,0,140], index near the teeth.
- Nibble: tiny forearm and head bobs. loop:true.

## Example
- "bite your nails nervously" -> {"durationMs":1600,"say":"Oh no, oh no...","sequence":{"loop":true,"frames":[{"t":0,"pose":{"RightUpperArm":[45,0,-20],"RightForearm":[0,0,140],"RightIndex1":[30,0,0]}},{"t":0.5,"pose":{"RightForearm":[0,0,148],"Head":[6,0,0]}},{"t":1,"pose":{"RightForearm":[0,0,140],"Head":[0,0,0]}}]}}
