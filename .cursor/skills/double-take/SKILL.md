---
name: double-take
description: Glances away, then snaps the head back for a surprised double take. Use when the command mentions double take, do a double take, "wait what", surprised look, startled glance, or a comedic head snap-back.
category: head
disable-model-invocation: true
subskills: [move-head-and-neck]
---

# Double Take

A casual glance, a return to center, then a sharp snap back — surprise.

## How
- Glance to one side, come back, then snap further with a small torso turn for the
  startle. Use Y yaw on `Neck`/`Head` and a touch of `Chest` Y.

## Example
- "do a double take" -> {"durationMs":1600,"say":"Wait... what?!","sequence":{"loop":false,"frames":[{"t":0,"pose":{"Neck":[0,0,0],"Head":[0,0,0]}},{"t":0.3,"pose":{"Neck":[0,18,0],"Head":[0,22,0]}},{"t":0.5,"pose":{"Neck":[0,0,0],"Head":[0,0,0]}},{"t":0.7,"pose":{"Neck":[0,30,0],"Head":[0,45,0],"Chest":[0,10,0]}},{"t":1,"pose":{"Neck":[0,30,0],"Head":[0,45,0],"Chest":[0,10,0]}}]}}
