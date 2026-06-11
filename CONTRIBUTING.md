# Contributing to slavex

Thanks for your interest! **slavex** is a browser game where a 3D humanoid in an apartment performs *any* natural-language command, driven by an LLM "brain" (the Cursor CLI agent) that composes from ~950 reusable motion skills. Contributions of all kinds are welcome — new skills, bug fixes, docs, and ideas.

## Code of Conduct

This project follows the [Contributor Covenant](CODE_OF_CONDUCT.md). By participating, you agree to uphold it.

## Getting set up

**Prerequisites**

- Node.js **>= 20**
- **Google Chrome** (for voice input via the Web Speech API)
- A logged-in **Cursor CLI** agent (`cursor-agent`) for the brain — an offline deterministic fallback runs if it's unavailable

```bash
git clone https://github.com/sumitaich1998/slavex.git
cd slavex
npm install
npm run dev          # http://localhost:5173 (open in Chrome)
```

> Tip: `BRAIN_MODEL=composer-2.5-fast npm run dev` gives much snappier responses while you develop.

## Project layout

| Path | What's there |
| --- | --- |
| `src/scene/` | the apartment, lighting, navigation + collision (`nav.js`) |
| `src/character/` | the rig, the two bodies, the pose/animation engine, retargeting |
| `src/voice/`, `src/ui/` | Web Speech input and the HUD |
| `server/` | Express API + the brain (`brain.js`, `brainPrompt.js`) + the skill loader (`skills.js`) |
| `.cursor/skills/` | the ~950 motion skills |
| `docs/` | architecture and guides |

See [ARCHITECTURE.md](ARCHITECTURE.md) for the full picture.

## Adding a skill (the easiest high-value contribution)

Each skill is a folder at `.cursor/skills/<name>/SKILL.md`. Read the **[skill-authoring guide](docs/skills.md)** for the format (frontmatter, atomic vs. composite, `subskills`) and a copy-paste template, then open a PR.

## Coding style

- ES modules, plain JavaScript (no TypeScript).
- Keep the brain prompt **bounded** — skills use progressive disclosure; don't bloat always-on content.
- Match the existing style; an `.editorconfig` is provided.
- Don't commit build artifacts (`dist/`) or `node_modules/`.

## Pull requests

1. Fork and branch from `master` (`feat/...`, `fix/...`, `docs/...`).
2. Keep PRs focused; describe the change and how you tested it.
3. Make sure `npm run build` passes (CI runs it).
4. Be kind and constructive.

## Reporting bugs / ideas

Use the issue templates. For security issues, see [SECURITY.md](SECURITY.md).

Happy hacking! 🎮
