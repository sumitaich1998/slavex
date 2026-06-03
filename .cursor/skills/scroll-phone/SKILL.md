---
name: scroll-phone
description: Mimes scrolling a phone, holding it up in one hand and swiping the thumb up the screen, on a loop. Use when the command mentions scroll your phone, swipe, scroll the feed, check your phone, or scroll through.
category: action
disable-model-invocation: true
subskills: [move-arm, move-hand-and-fingers]
---

# Scroll the Phone

Hold a phone up in one hand and swipe the thumb up the screen over and over.

## How
- Hold the phone: LeftUpperArm:[45,0,30], LeftForearm:[0,0,-110].
- Swipe: flick the left thumb up/down. loop:true.

## Example
- "scroll through your phone" -> {"durationMs":1800,"say":"Just scrolling.","sequence":{"loop":true,"frames":[{"t":0,"pose":{"LeftUpperArm":[45,0,30],"LeftForearm":[0,0,-110],"LeftThumb1":[20,0,-40]}},{"t":0.5,"pose":{"LeftThumb1":[55,0,-40]}},{"t":1,"pose":{"LeftThumb1":[20,0,-40]}}]}}
