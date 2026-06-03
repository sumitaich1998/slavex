---
name: look-down
description: Drops the chin to look downward at the floor. Use when the command mentions look down, glance down, look at the floor, look at the ground, "eyes down", or lowering the gaze.
category: head
disable-model-invocation: true
subskills: [move-head-and-neck]
---

# Look Down

The chin drops to gaze downward.

## How
- Pitch down on X (positive = look down), split across `Neck` and `Head`.
- Optionally aim the gaze at a low world point with top-level `lookAt`.

## Example
- "look down at the floor" -> {"durationMs":600,"say":"Looking down.","pose":{"Neck":[18,0,0],"Head":[20,0,0]}}
