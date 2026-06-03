---
name: salute
description: Snaps a crisp military salute, bringing the right hand up to the brow. Use when the command mentions salute, at attention, yes sir, hand to brow, or military greeting.
category: emotive
disable-model-invocation: true
subskills: [move-arm, bend-elbow]
---
# Salute

A crisp salute: bring the right hand up to the brow with the forearm angled, head
held high. A held pose (snap into it quickly).

## How
- Hand to brow: `RightUpperArm:[70,0,-40]` (elbow out/forward),
  `RightForearm:[0,0,135]` (hand up to the forehead), flat hand `RightHand:[0,0,0]`.
- Chin level/up: `Head:[-5,0,0]`. Keep the body tall and still.

## Example
- "give a salute" -> `{"durationMs":1200,"say":"Yes sir!","pose":{"RightUpperArm":[70,0,-40],"RightForearm":[0,0,135],"RightHand":[0,0,0],"Head":[-5,0,0]}}`
