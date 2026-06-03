---
name: check-phone-time
description: Mimes checking the time on a phone, raising it for a quick glance then lowering it. Use when the command mentions check the time, what time is it, glance at your phone, or check your phone for the time.
category: action
disable-model-invocation: true
subskills: [move-arm, move-head-and-neck]
---

# Check Phone Time

Lift a phone up for a quick glance, tip the head to read it, then lower it.

## How
- Raise the phone: RightUpperArm:[45,0,-30], RightForearm:[0,0,115].
- Glance down at it (Head:[10,0,0]) then lower. loop:false.

## Example
- "check the time on your phone" -> {"durationMs":1300,"say":"Hmm, getting late.","sequence":{"loop":false,"frames":[{"t":0,"pose":{"RightUpperArm":[40,0,-20],"RightForearm":[0,0,90]}},{"t":0.5,"pose":{"RightUpperArm":[45,0,-30],"RightForearm":[0,0,115],"Neck":[8,0,0],"Head":[12,0,0]}},{"t":1,"pose":{"RightUpperArm":[0,0,-90],"RightForearm":[0,0,0],"Neck":[0,0,0],"Head":[0,0,0]}}]}}
