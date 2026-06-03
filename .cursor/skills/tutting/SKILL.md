---
name: tutting
description: Performs tutting, making crisp right-angle geometric shapes with the arms and elbows like Egyptian hieroglyphs. Use when the command mentions tutting, king tut, or geometric arm dance.
category: dance
disable-model-invocation: true
subskills: [move-arm]
---
# tutting

Build sharp 90-degree shapes with the arms — boxes and right angles at the shoulders and elbows — snapping cleanly from one shape to the next. A non-looping `sequence`.

## How
- Both elbows bent to right angles across the body (`*Forearm:[0,0,∓90]`).
- Raise one upper arm to make an L (`LeftUpperArm:[90,0,0]`), keeping the elbow square.
- Switch which arm is raised; keep every angle crisp. Return to the base box.

## Example
- "do some tutting" -> `{"durationMs":2400,"say":"Tut.","sequence":{"loop":false,"frames":[{"t":0,"pose":{"LeftUpperArm":[0,0,0],"LeftForearm":[0,0,-90],"RightUpperArm":[0,0,0],"RightForearm":[0,0,90]}},{"t":0.33,"pose":{"LeftUpperArm":[90,0,0],"LeftForearm":[0,0,-90],"RightUpperArm":[0,0,0],"RightForearm":[0,0,90]}},{"t":0.66,"pose":{"LeftForearm":[0,0,-90],"RightUpperArm":[90,0,0],"RightForearm":[0,0,90]}},{"t":1,"pose":{"LeftUpperArm":[0,0,0],"LeftForearm":[0,0,-90],"RightUpperArm":[0,0,0],"RightForearm":[0,0,90]}}]}}`
