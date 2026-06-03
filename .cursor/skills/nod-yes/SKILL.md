---
name: nod-yes
description: Nods the head up and down to say yes or agree. Use when the command mentions nod, nod yes, "say yes", agree, "mhm", "uh huh", approve with a nod, or nodding in agreement.
category: head
disable-model-invocation: true
subskills: [move-head-and-neck]
---

# Nod Yes

The head rocks down and up a couple of times — agreement.

## How
- Pitch the head on X (positive = chin down, negative = up), split across `Neck`
  and `Head`.
- Loop a gentle down/up rock.

## Example
- "nod your head" -> {"durationMs":1200,"say":"Mhm, yes.","sequence":{"loop":2,"frames":[{"t":0,"pose":{"Neck":[-6,0,0],"Head":[-12,0,0]}},{"t":0.5,"pose":{"Neck":[8,0,0],"Head":[15,0,0]}},{"t":1,"pose":{"Neck":[-6,0,0],"Head":[-12,0,0]}}]}}
