---
name: turn-page
description: Mimes turning a page, licking a fingertip then flicking a page over. Use when the command mentions turn the page, flip the page, next page, or turn a page.
category: action
disable-model-invocation: true
subskills: [move-arm, move-hand-and-fingers]
---

# Turn a Page

Reach to the corner of a page and flick it over to the other side.

## How
- Reach the corner: RightUpperArm:[70,0,-20], RightForearm:[0,0,70], index leading.
- Flick over: sweep the forearm across to the left. loop:false.

## Example
- "turn the page" -> {"durationMs":1100,"say":"Next page.","sequence":{"loop":false,"frames":[{"t":0,"pose":{"RightIndex1":[0,0,0],"RightIndex2":[0,0,0],"RightIndex3":[0,0,0],"RightMiddle1":[80,0,0],"RightMiddle2":[80,0,0],"RightMiddle3":[70,0,0],"RightRing1":[80,0,0],"RightRing2":[80,0,0],"RightRing3":[70,0,0],"RightPinky1":[80,0,0],"RightPinky2":[80,0,0],"RightPinky3":[70,0,0],"RightThumb1":[60,0,40],"RightThumb2":[50,0,0],"RightUpperArm":[70,0,-25],"RightForearm":[0,0,75]}},{"t":1,"pose":{"RightUpperArm":[70,0,20],"RightForearm":[0,0,55]}}]}}
