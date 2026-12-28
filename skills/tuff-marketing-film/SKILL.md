---
name: tuff-marketing-film
description: Use when building, extending, re-timing, re-rendering or QA-checking a narrated promo, explainer, investor, sales or product film made in code (Remotion or other React video, optionally with Blender 3D plates) for any brand, including teasers, cutdowns and feature explainers; when starting a new film look, style frame or motion proof; when a render looks out of sync, too fast, juddery or stuttering, or shows speed jumps, black, frozen or flashing frames, dropped 3D frames, missing recent edits or the wrong loudness; or when a finished film is about to go to the owner.
---

# Tuff Marketing: promo film

## Overview

The method for a polished narrated film in Remotion at 60 fps, with optional Blender 3D plates. It has been
proven on a roughly 4-minute investor film rendered in three languages, one of them right-to-left.

**Core principle: the narration is the clock.** Every move is timed to a spoken word on one scene clock.
Nothing reaches the owner until it has passed measured checks and a fresh reviewer has gone through the
rendered video frame by frame.

**REQUIRED BACKGROUND:** `tuff-marketing`, which covers the brand pack and the shared rules (versioned renders,
open the file without auto-playing it, source language first). Its rules are not repeated here.

**If `references/` and `scripts/` are not beside this file,** your platform copied `SKILL.md` on its own. They are in the
Tuff Marketing repo checkout (`Tuff-House/Tuff-Marketing`), under `skills/tuff-marketing-film/`; clone or pull it, and
run the scripts from there.

| Before this skill | After or beside it |
|---|---|
| `tuff-marketing-script`: the approved spec (rows, cards, cut key) | `tuff-marketing-languages`: other languages, right-to-left, subtitles, time maps |
| `tuff-marketing-voice-music`: approved takes, music bed, beat grid, mix targets | `tuff-marketing-deck`: a deck built from the finished film |

**Not for:** writing or changing the words, casting voices or picking music, or translating.

## Build order

Each stage passes its gate before the next one starts. Scripts live in this skill's `scripts/` folder.

| # | Stage | Gate | Detail |
|---|---|---|---|
| 0 | Read the brand pack and the film's decisions | audience (§2), claims (§3) and look (§6) are filled, or the owner has answered | below |
| 1 | Style frame: one still | owner approves | `references/look-and-style-frame.md` |
| 2 | 15-second proof at true pace and full fps | owner approves the motion | same |
| 3 | Manifest and rows from the approved spec and takes (`manifest.py`, `rows.py`) | every clip fits; overrides sum to zero | `references/timing-model.md` |
| 4 | Scenes on the scene clock (`time.ts`), one row at a time | still-review loop for every touched row | timing model, look |
| 5 | 3D plates (optional; you write the plate script to the contract) | `track.json` checked; plate scanned on video | `references/3d-plates.md` |
| 6 | Full render | fresh bundle (stamp check), new `-vN` name | `references/render-and-master.md` |
| 7 | Master (`master.py`) | loudness and ceiling met; voice-to-music balance kept | same |
| 8 | QA gates 1–5 | all pass | `references/qa-gates.md` |
| 9 | Owner hand-off | tuff-marketing shape plus the film notes below | below |

- The style frame may start once the audience and §6 are set, before the script is approved. Its headline is a
  locked line or an approved claim. The full build (stage 3 on) waits for the approved script and takes.
- A new scene in an approved look skips stages 1 and 2 but gets a true-pace proof of the rows it changes.
- **No rows file, no build and no QA verdict.** Stop and make it (stage 3).
- **Filming the real product's screens** (demo accounts, staging not production, per-language capture, the
  never-in-frame list, capture against rebuild): **`references/app-capture.md`**, before stage 4.
- **A vertical social cutdown** of a finished film (9:16, 1:1, 4:5, burned-in captions) re-lays-out its scenes
  instead of cropping them: **`references/vertical-cutdowns.md`**.

## Film decisions

Keep one table per film in the project, `film-decisions.md`, one line per decision:
`| Topic | Decision | Date | Approved by |`, for example `| Transition kit | whip/zoom/rise/fade, kit lengths |
2026-12-18 | <owner> |`.

- It covers the audience and market, how the product is framed, the role names, the quality bar, the approved
  takes, the music bed, the transition kit and the look version.
- Every builder reads it right after the brand pack. **A line changes only on the owner's word.**
- If the audience or market is blank, **stop and ask, and wait for the answer.** A film built for an assumed
  audience gets rejected whole.
- When a recipe or note describes a rejected version, mark it superseded at the top. Agents follow whatever
  they read first.

## Quick reference

| Item | Default |
|---|---|
| Frame and encode | 1920×1080, 60 fps, H.264 High, CRF 16, yuv420p |
| File keys | `<cut>` = the script's cut key, carrying the language: `rows.<cut>.json`, `public/narration/<cut>/` |
| Row transitions | whip 0.55 s · zoom 0.6 s · rise 0.6 s · fade 0.5 s · cut 0 (carry only); no per-row lengths |
| In-scene moves (60 fps) | shape morph 27–30 f · mask wipe / zoom-through 30–39 f · slide-blur headline 18–24 f · highlight sweep at most twice a minute |
| Easing | EMPH (0.2,0,0,1) camera and morphs · PAN (0.42,0,0.08,1) whips · GLIDE (0.45,0,0.15,1) device glides |
| Word reveal | fade + 8 px blur + 14 px rise, 14 f per word, 4 f stagger |
| Row length | at least the spec's length and 0.15 s voice delay + clip + 0.85 s tail |
| Read minimum | max(3.0 s, 1.0 s + 0.4 s per word), plus 1.0 s for a stat card; ≥ 1 s settle after the voice |
| Beats | big moments on downbeats; other events move ≤ ±0.25 s to a beat; the narration never moves |
| Language time map | `tuff-marketing-languages` `time-map.ts`; `pace-check.ts`: no speed change above 0.25 within 0.2 s |
| Type at final framing | body ≥ 24 px on push-ins; locked lines ≥ 64 px; legal line ≥ 14 px |
| Motion blur | moves only; 180° shutter; opaque stack 1, 1/2, 1/3 …; samples follow the speed (≤ 14) |
| Master | gain to −14 LUFS; true-peak limiter only if the peak would pass the working ceiling (−1.5 dBTP less 0.5 dB of encoder headroom); never dynamic loudnorm |
| Gates | freeze ui 1.5 / type 3.0 / hold 3.5 s (whole freeze, strictest kind) · luma jump ≤ 40 · VO found within 30 ms |

## Scripts

These need Python 3.8+ and ffmpeg (no ffprobe); `time.ts` needs Node 22.18+ outside Remotion. Run each one
through its interpreter. Every script has `--help`.

| Script | Does |
|---|---|
| `manifest.py <takes-dir> <manifest.json>` | takes → manifest, with lengths measured by decoding |
| `rows.py <spec.md> <rows.json> --manifest …` | spec + manifest → rows file; fails on a clip that doesn't fit |
| `time.ts` (copy into `src/`) | the scene clock: `cutInto`, `svo`, `sceneT`, `sceneAt`, `sceneBeat`, `filmCards` |
| `qa_inputs.py <rows> <manifest> <outdir>` | spans, clip places and mix spans for the checks below |
| `check_render.py <master> --spans … --expect-sec …` | duration, loudness, black, freeze, flash |
| `vo_sync.py <master> <clips.json>` | each narration clip found at its place |
| `card_holds.py <cards.json>` | every card readable for its read minimum |
| `motion_pops.py <master>` | one-frame spikes and dips to confirm on move sheets |
| `layer_drops.py <master> <from> <to>` | dropped plate or overlay frames |
| `sheet.py contact\|move …` | contact sheet (every 2 s, every row); dense frames across a move |
| `master.py <unmastered> <out> --spans …` | gain, plus a limiter when needed; refuses to overwrite |

## Common mistakes

| Mistake | Fix |
|---|---|
| Trusting a render without checking what it bundled | stamp before the render; afterwards `find src public -newer <stamp>` prints nothing (four causes: `render-and-master.md` §2) |
| Timing scenes or QA by hand without a rows file | build it with `rows.py`; without it, stop |
| A raw film-second number in a scene | `time.ts` helpers; otherwise the beat misses its word in every other language |
| Sound effects on the film clock | `sceneAt`, or they fire early wherever a language stretches the row |
| A piecewise-linear language time map | `time-map.ts` from `tuff-marketing-languages`; straight lines jump speed at pauses ("cut-ins") |
| Speeding up or stretching a voice clip to fit | overrides that sum to zero, a grown row, or an approved trim |
| Renumbering rows, or reusing a retired id | highest id ever used + 1 |
| A custom transition length for one row | the kit's lengths; a hard cut only as a carry |
| A full build before the style frame and proof | stages 1 and 2 first |
| Low-res or placeholder UI because "it's only an animatic" | vector rebuilds with real strings, or captures at 2–3× |
| Visible story scaffolding (chapter cards, "Why?" stops) | the framework stays the builder's map; hand off by word play, callback or match cut |
| Passing a freeze, pop or plate flag without looking | every flag gets a move sheet; the scripts find candidates, the move sheet gives the verdict |
| Concluding a plate broke from one still | judge rendered video; `layer_drops.py` on the fully-in window |
| Believing a model's critique of sync or judder | measure it: `vo_sync.py`, word onsets, move sheets |
| Dynamic loudnorm on a mix | `master.py`: one gain, plus a limiter only if needed |
| Reporting the listen-through as passed without listening | say so, and ask the owner for it |
| A missing per-language file silently falls back | log which file each loader used; check before a full render |
| Rendering in a fresh worktree or clone | it lacks the ignored media; rebuild from the README table |
| Symlinking plates or beds into a worktree's `public/` | Remotion 404s a symlink out of the project: hard-link or copy, then checksum (`render-and-master.md` §4) |
| A full render in the foreground, or two at once | one detached job at a time, with a log and a completion marker; after an out-of-memory kill, lower `--concurrency` (§5) |

## Owner hand-off (film additions to the tuff-marketing shape)

- Report the runtime, the integrated loudness and true peak, each gate with its result, and the independent
  review's open findings.
- The owner reviews by watching and sends screenshots or rough timestamps. Log each note in the project's
  feedback or wishlist file **before** fixing, then fix against that list.
- Offer one recommendation and at most two options. Offer the next version only for real leftovers.
- Subtitles ship with each master (`tuff-marketing-languages`).

## Never

- Speed up or time-stretch narration, or regenerate a take the owner has locked.
- Copy another company's footage, UI, logo, fonts, music, sound effects or sonic logo. Emulate pace, easing and
  layout only.
- Show visible framework labels, low-res or photographed UI, or stepped typewriter text.
- Commit plates, beds or renders to git. List them in the README's regeneration table instead.
