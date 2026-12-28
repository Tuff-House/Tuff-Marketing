---
name: tuff-marketing
description: Use when starting any marketing production job (a promo or explainer film, its script, narration or music, a sales deck, or a translated or right-to-left version of any of these), when unsure which Tuff Marketing skill applies, or when a project has no brand pack yet and copy, claims, prices or brand wording are about to be written.
---

# Tuff Marketing

## Overview

The hub for the Tuff Marketing family. It routes a job to the right skill and holds the rules every skill in the family shares. **Core principle:** brand facts live in the project's brand pack. The skills hold the method. A skill never invents a claim, a number, a price or a locked line.

## Which skill

| The job | Skill |
|---|---|
| Write or rework the script, narration lines, on-screen cards, sales copy | `tuff-marketing-script` |
| Build, change, render or QA the film itself (Remotion, 3D plates, transitions, timing) | `tuff-marketing-film` |
| Cast a narrator, generate takes, make or pick music, mix and master | `tuff-marketing-voice-music` |
| Turn a film and product docs into a .pptx sales deck | `tuff-marketing-deck` |
| Make another language of a film, a deck or subtitles, including right-to-left | `tuff-marketing-languages` |

A full film job runs script → voice and music → film → language versions → deck. Each stage hands the next one a finished, owner-approved artifact.

**If `templates/` is not beside this file,** your platform copied `SKILL.md` on its own. It is in the Tuff
Marketing repo checkout (`Tuff-House/Tuff-Marketing`), under `skills/tuff-marketing/`; clone or pull it. The
same goes for every other skill's `references/` and `scripts/`.

## The brand pack (read it first, every time)

Find it in this order and stop at the first hit:

1. A path named in the project's `CLAUDE.md` or `AGENTS.md`.
2. `brand-pack.md` at the project root, then `docs/brand-pack.md`.
3. A project skill whose name ends in `-brand-pack` or `-claims-guard`.

No brand pack? Copy `templates/brand-pack.md` from this skill's folder to the project root. Fill in only what the owner or the product docs state, and leave the rest blank with `TBD`. Ask the owner for the blanks that block the job, such as locked lines, approved claims and price. Do not guess them.

What the brand pack decides, and what the skills defer to it on:

- Locked lines (tagline, mission, vision): used verbatim, never paraphrased.
- Approved claims and their status. "Rolling out" is said as rolling out, never as live.
- The never-say list. It beats any catchy line a skill suggests.
- Visual identity, voice casting, music direction and the mix.
- Prices and commercial terms allowed in public material.
- Languages, glossaries and native reviewers.

When the brand pack and the product docs disagree, stop and ask the owner. Do not pick one.

The sections rank. §3 (approved claims) is the only source of capability claims. §2 "words that land" and §4 "say instead" are tone guidance: a phrase from them that implies a capability (a feature, a speed, a report) still needs its own §3 entry. §1 lines are used whole or not at all. In another language, the locked line is its owner-approved transcreation recorded in §9, used verbatim from then on.

**Owner not reachable?** Don't stop. Write the open questions, each with the assumption the draft uses, into `owner-questions.md` beside the work. Mark the version "written on assumptions" in its title and hand-off. Nothing marked that way is published.

## Shared rules

| Rule | Why |
|---|---|
| Every claim on screen, in narration or on a slide traces to the brand pack's approved claims or to product docs marked built | One invented claim in a sales asset costs more than the asset earns |
| Stats carry a source line: publisher, title, year, population | Buyers check, and an unsourced stat reads as made up |
| Finished renders and decks are never deleted or overwritten. Re-renders get `-v2`, `-v3` | The owner compares versions, and an overwritten approved cut is gone |
| Show the owner English (or the source language) first. Other languages start after it is approved. If the owner asks for several languages at once, build them, deliver the source language first, and mark the others "draft until the source is approved" | Translating an unapproved cut doubles every fix |
| Show finished files to the owner without playing them. Video: `open film.mp4` (QuickTime opens paused). Decks: open the PDF. Audio: reveal it in Finder (`open -R take.wav`), because `open` can hand a WAV to a player that starts at once | Unexpected sound in a meeting or a call is a real cost |
| Look at the output before calling it done: frames, slide renders, a listen-through | "It built" and "it is right" are different checks |
| Parallel builders each get their own worktree or folder and their own files | Two writers in one tree overwrite each other silently |
| Judgment calls go to the owner in the hand-off message, named plainly (audience, price shown, a claim's wording) | The owner can veto in a line, and a hidden call costs trust |

## Hand-off message shape

1. What is ready, with the file path, and that it is open.
2. What it contains: structure in a few lines.
3. Checks run and their results.
4. Judgment calls the owner should confirm.
5. Checks a person still has to do (listen-throughs, native review, opening in PowerPoint), each with who should do it.
   An agent that cannot listen or read a language says so here, and does not report those checks as passed.
6. Anything not done or deferred, and why.
