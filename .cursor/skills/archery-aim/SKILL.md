---
name: archery-aim
description: Mimes drawing and aiming a bow, with the left arm extended holding the bow and the right hand drawn back to the cheek. Use when the command mentions archery, aim a bow, draw a bow, shoot an arrow, or nock and aim.
category: sport
disable-model-invocation: true
subskills: [move-arm, bend-elbow, move-head-and-neck]
---
# Archery Aim

Hold a steady aim: the left (bow) arm extends straight forward, the right hand
draws back to the cheek, and the gaze sights down the arrow.

## How
- Bow arm: `LeftUpperArm:[90,0,0]`,`LeftForearm:[0,0,0]` (straight forward).
- Draw hand: `RightUpperArm:[60,0,0]`,`RightForearm:[0,0,135]` (hand back to face).
- Sight slightly along the line: `Neck:[0,-8,0]`,`Head:[0,-8,0]`.
- A held `pose`; emit a quick relaxed arms-down pose afterward to "loose" the shot.

## Example
- "aim the bow" -> `{"durationMs":1500,"say":"Steady...","pose":{"LeftUpperArm":[90,0,0],"LeftForearm":[0,0,0],"RightUpperArm":[60,0,0],"RightForearm":[0,0,135],"RightHand":[0,0,0],"Neck":[0,-8,0],"Head":[0,-8,0]}}`
