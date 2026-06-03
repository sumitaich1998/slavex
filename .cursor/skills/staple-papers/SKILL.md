---
name: staple-papers
description: Mimes stapling papers, pressing down sharply with the heel of the palm a couple of times. Use when the command mentions staple, staple the papers, use a stapler, or staple it together.
category: action
disable-model-invocation: true
subskills: [move-arm, move-hand-and-fingers]
---

# Staple Papers

Place a hand over a stapler at the desk and press down with a sharp punch.

## How
- Hand over the stapler: RightUpperArm:[68,0,-18], RightForearm:[0,0,60], palm flat.
- Press: punch the forearm down and back. loop:2.

## Example
- "staple the papers" -> {"durationMs":1300,"say":"Chunk.","sequence":{"loop":2,"frames":[{"t":0,"pose":{"RightUpperArm":[68,0,-18],"RightForearm":[0,0,60]}},{"t":0.5,"pose":{"RightUpperArm":[72,0,-18],"RightForearm":[0,0,45]}},{"t":1,"pose":{"RightUpperArm":[68,0,-18],"RightForearm":[0,0,60]}}]}}
