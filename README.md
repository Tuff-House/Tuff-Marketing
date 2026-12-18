# Sigma Studio: marketing production skills

A skill family that teaches an agent (Claude Code, Codex) to produce marketing material end to end:
the promo script, the narrated promo film, the voice and music, the sales deck, and the same material
in other languages, including right-to-left ones such as Arabic.

The method comes from a real production: a four-minute investor film in Remotion and Blender, rendered
in English, Russian and Arabic at 60 fps, a 22-slide sales deck in all three languages, and the talk track
that sells each point live. Every rule in these skills is something that production needed or got wrong first.

**The skills hold the method. Your project holds the brand.** Locked wording, approved claims, prices,
palette, the chosen narrator and the never-say list live in a *brand pack* inside your project.
The skills read it first and never invent a claim. A template ships with the hub skill
(`skills/sigma-studio/templates/brand-pack.md`).

## The skills

| Skill | Covers |
|---|---|
| `sigma-studio` | Hub: which skill to use, the brand-pack rule, shared rules, the hand-off message |
| `studio-promo-script` | Script structure, buyer-first copy, pace, on-screen cards, claims discipline, talk tracks |
| `studio-promo-film` | Remotion film build: look, transitions, narration-driven timing, 3D plates, render, QA gates |
| `studio-voice-and-music` | Narrator casting rounds, TTS takes and checks, music generation, mix and master |
| `studio-sales-deck` | A .pptx sales deck from a film and product docs: real product frames, structured layouts, speaker notes, QA |
| `studio-language-versions` | Transcreation, narration and retiming per language, right-to-left mirroring, subtitles, native review |

A full job runs script, then voice and music, then film, then language versions, then the deck.

## Install

```bash
git clone https://github.com/Tuff-House/Sigma-Studio.git
cd Sigma-Studio
```

**macOS / Linux:**
```bash
chmod +x install.sh && ./install.sh
```

**Windows (PowerShell):**
```powershell
./install.ps1
```

The installer links each skill into both `~/.claude/skills` (Claude Code) and `~/.agents/skills` (Codex),
so one `git pull` updates every agent on the machine. It skips any skill name that already exists and never
overwrites. Restart Claude Code or Codex afterwards.

**Manual install:** copy the folders in `skills/` into `~/.claude/skills/` and/or `~/.agents/skills/`.
A skill is just a folder with a `SKILL.md`; there is no build step.

## Start a project

1. Copy `skills/sigma-studio/templates/brand-pack.md` to your project root as `brand-pack.md`.
2. Fill in what the owner has approved: locked lines, buyers, approved claims with sources, never-say list,
   visual identity, prices allowed in public material, languages. Leave the rest `TBD`.
3. Ask your agent for the job ("write a 90-second promo script for …"). The hub routes it.

## What is not in this repo

No brand's media, claims or wording, and no API keys. Scripts that call an API read the key from an
environment variable and send it only as a request header. Never commit a brand pack with unreleased
prices or claims to a public repo.

## Contributing

Skills here follow test-first skill writing: watch an agent fail the task without the skill, write the
skill against those failures, then check that an agent with the skill gets it right. Keep `SKILL.md`
under about 250 lines and move heavy material into `references/`.

## License

MIT
