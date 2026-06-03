---
name: read-newspaper
description: Mimes reading a newspaper, holding it wide open in both hands, shaking it straight, and scanning. Use when the command mentions read the newspaper, read the paper, newspaper, or check the headlines.
category: action
disable-model-invocation: true
subskills: [move-arm, move-head-and-neck]
---

# Read the Newspaper

Hold a wide paper up in both hands, snap it open, and scan across it.

## How
- Hold wide: LeftUpperArm:[80,0,15], LeftForearm:[0,0,-70], RightUpperArm:[80,0,-15], RightForearm:[0,0,70].
- Snap open and scan: small forearm jolt, head pans. loop:false.

## Example
- "read the newspaper" -> {"durationMs":2200,"say":"Lets see the news.","sequence":{"loop":false,"frames":[{"t":0,"pose":{"LeftUpperArm":[80,0,15],"LeftForearm":[0,0,-70],"RightUpperArm":[80,0,-15],"RightForearm":[0,0,70]}},{"t":0.4,"pose":{"LeftForearm":[0,0,-60],"RightForearm":[0,0,60]}},{"t":1,"pose":{"LeftForearm":[0,0,-70],"RightForearm":[0,0,70],"Neck":[0,18,0],"Head":[0,14,0]}}]}}
