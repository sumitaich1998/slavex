---
name: shake-head-no
description: Shakes the head left and right to say no or disagree. Use when the command mentions shake your head, "say no", disagree, "nope", "uh uh", decline, or shaking the head no.
category: head
disable-model-invocation: true
subskills: [move-head-and-neck]
---

# Shake Head No

The head turns side to side a couple of times — disagreement.

## How
- Yaw the head on Y (positive = toward its right, negative = left), split across
  `Neck` and `Head`.
- Loop a left/right rock.

## Example
- "shake your head no" -> {"durationMs":1200,"say":"Nope.","sequence":{"loop":2,"frames":[{"t":0,"pose":{"Neck":[0,-12,0],"Head":[0,-22,0]}},{"t":0.5,"pose":{"Neck":[0,12,0],"Head":[0,22,0]}},{"t":1,"pose":{"Neck":[0,-12,0],"Head":[0,-22,0]}}]}}
