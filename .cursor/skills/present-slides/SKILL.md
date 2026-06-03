---
name: present-slides
description: Mimes presenting slides, gesturing an open hand to a screen while clicking a clicker with the other. Use when the command mentions present, presentation, next slide, point at the screen, or give a talk.
category: action
disable-model-invocation: true
subskills: [move-arm, move-hand-and-fingers]
---

# Present Slides

Hold an open hand toward a screen to one side while clicking to the next slide with the other.

## How
- Open hand to the screen: RightUpperArm:[80,0,-30], RightForearm:[0,0,20], fingers open.
- Clicker hand: left index taps. loop:2.

## Example
- "present the slides" -> {"durationMs":1800,"say":"On to the next slide.","sequence":{"loop":2,"frames":[{"t":0,"pose":{"RightUpperArm":[80,0,-35],"RightForearm":[0,0,15],"LeftUpperArm":[50,0,30],"LeftForearm":[0,0,-70],"LeftIndex1":[20,0,0]}},{"t":0.5,"pose":{"LeftIndex1":[55,0,0]}},{"t":1,"pose":{"LeftIndex1":[20,0,0]}}]}}
