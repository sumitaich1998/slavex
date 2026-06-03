---
name: headbang
description: Bangs the head down and up rhythmically to music. Use when the command mentions headbang, head bang, rock out, bang your head, jam, "to the beat", or thrashing the head to music.
category: head
disable-model-invocation: true
subskills: [move-head-and-neck]
---

# Headbang

The head drives down and up rhythmically — rocking out.

## How
- Pitch the head hard on X (down positive, up negative) with `Neck` following at
  about half, in a fast continuous loop.

## Example
- "headbang to the music" -> {"durationMs":1400,"say":"Rock on!","sequence":{"loop":true,"frames":[{"t":0,"pose":{"Neck":[-12,0,0],"Head":[-25,0,0]}},{"t":0.5,"pose":{"Neck":[18,0,0],"Head":[35,0,0]}},{"t":1,"pose":{"Neck":[-12,0,0],"Head":[-25,0,0]}}]}}
