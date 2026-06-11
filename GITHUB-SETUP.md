# Publishing slavex to GitHub

A short checklist to keep the repo public-ready. The repo lives at
**https://github.com/sumitaich1998/slavex**.

## 1. Placeholders — ✅ done

All placeholders are baked in: GitHub user `sumitaich1998`, author `Sumit Aich`,
contact `aich.1998@gmail.com`. If anything new is added with a placeholder, find it with:

```bash
grep -rIl "YOUR_GITHUB_USERNAME\|<YOUR NAME>\|your-email@example.com" . \
  --exclude-dir=node_modules --exclude-dir=dist --exclude-dir=.git
```

## 2. Commit & push

```bash
git add -A
git commit -m "your message"
git push -u origin master    # remote 'origin' -> github.com/sumitaich1998/slavex
```

## 3. Polish the repo page

- **Description:** `Talk to a humanoid in a 3D apartment — on screen, in VR, or in your real room (MR). Voice/text commands, an open-source BYO-key LLM brain, and ~950 composable motion skills.`
- **Topics** (top of the repo page): `three-js`, `webgl`, `3d`, `game`, `voice-control`, `speech-recognition`, `llm`, `ai-agent`, `webxr`, `vr`, `mixed-reality`, `quest-3`, `agent-skills`, `humanoid`, `character-animation`, `javascript`, `vite`
- Enable **Issues** and **Discussions**.
- Set the **social preview** (Settings → Social preview) to `docs/media/demo.gif` or a frame of it — that's what shows when the repo is shared.
- Pin the repo on your profile.

## 4. Share it

A crisp demo GIF + a one-line hook on Hacker News, r/programming, or X goes a long way. Good luck! ⭐
