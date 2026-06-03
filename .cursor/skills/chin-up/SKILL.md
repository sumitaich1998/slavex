---
name: chin-up
description: Lifts the chin with a slightly raised chest for a confident, proud bearing. Use when the command mentions chin up, "head held high", confident posture, stand proud, "keep your chin up", or lifting the chin.
category: head
disable-model-invocation: true
subskills: [move-head-and-neck]
---

# Chin Up

The chin lifts a touch and the chest opens slightly — a confident bearing. Smaller
and more poised than a full "look up".

## How
- Lift the chin with a gentle X (negative = up): `Neck:[-10,0,0]`, `Head:[-15,0,0]`.
- Open the chest a little for posture: `Chest:[-5,0,0]`.

## Example
- "chin up" -> {"durationMs":700,"say":"Chin up!","pose":{"Neck":[-10,0,0],"Head":[-15,0,0],"Chest":[-5,0,0]}}
