---
name: sneeze
description: Sneezes, the head tipping back then snapping forward into both hands. Use when the command mentions sneeze, achoo, gesundheit, a big sneeze, or sneeze into your hands.
category: gesture
disable-model-invocation: true
subskills: [move-head-and-neck, move-arm, move-torso]
---

# Sneeze

Tip the head back as the sneeze builds, then snap it forward into both cupped hands.

## How
- Build: head back (Neck/Head X negative), hands rising.
- Achoo: snap the head and torso forward, hands to the face. loop:false.

## Example
- "sneeze" -> {"durationMs":1300,"say":"Ah... ah... ACHOO!","sequence":{"loop":false,"frames":[{"t":0,"pose":{"Neck":[-16,0,0],"Head":[-18,0,0],"LeftUpperArm":[40,0,25],"LeftForearm":[0,0,-110],"RightUpperArm":[40,0,-25],"RightForearm":[0,0,110]}},{"t":0.5,"pose":{"Spine":[22,0,0],"Neck":[18,0,0],"Head":[18,0,0],"LeftForearm":[0,0,-135],"RightForearm":[0,0,135]}},{"t":1,"pose":{"Spine":[0,0,0],"Neck":[0,0,0],"Head":[0,0,0]}}]}}
