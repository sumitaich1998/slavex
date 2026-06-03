---
name: talk-on-phone
description: Mimes talking on a phone, holding a hand to the ear with the head tilted slightly toward it. Use when the command mentions phone, talk on the phone, call someone, answer the phone, or hold a phone to your ear.
category: action
disable-model-invocation: true
subskills: [move-arm, bend-elbow]
---
# Talk on Phone

Hold the right hand up to the ear (loosely gripping a phone) with the head tilted
toward the hand. A held pose with a line of dialogue.

## How
- Hand to ear: `RightUpperArm:[30,0,-10]`,`RightForearm:[0,0,150]`; curl the
  fingers a bit to grip (`RightIndex1/RightMiddle1/RightRing1/RightPinky1:[40,0,0]`).
- Tilt the head toward the hand: `Head:[0,0,-8]`.
- A held `pose`; use `say` for what they're saying.

## Example
- "talk on the phone" -> `{"durationMs":1500,"say":"Hello?","pose":{"RightUpperArm":[30,0,-10],"RightForearm":[0,0,150],"Head":[0,0,-8],"RightIndex1":[40,0,0],"RightMiddle1":[40,0,0],"RightRing1":[40,0,0],"RightPinky1":[40,0,0]}}`
