---
name: tuff-marketing-languages
description: Use when making another language version of an approved promo or explainer film, sales deck or subtitle track, including right-to-left languages such as Arabic, Hebrew, Persian or Urdu; when translated narration drifts off the picture, has cut-ins or sounds sped up; when a translated or mirrored render shows misaligned, missing, clipped, reversed or untranslated text; when a narration take in another language sounds wrong to a native speaker but passes WER; or when localized UI, cards or 3D screens are about to show a language the product may not support yet.
---

# Tuff Marketing: language versions

## Overview

Same film, same style, same cut. Only the words, the voice and the timing change language.

**Core principle:** a language version is judged on what the viewer gets: the rendered frames, the voice they hear, and whether the product really speaks that language. A DOM check, a WER score or the code as it stands after the render does not count as evidence.

**REQUIRED BACKGROUND:** `tuff-marketing` covers the brand pack, the shared rules, the owner-not-reachable rule and the hand-off message. This skill does not repeat them. Neighbours:
- `tuff-marketing-script` writes the transcreated script;
- `tuff-marketing-voice-music` casts the voice, generates the takes and mixes them;
- `tuff-marketing-film` owns the build, the rows file, the render settings and the general QA gates;
- `tuff-marketing-deck` builds the deck.

Below, `<skill>` is this skill's folder (for example `~/.claude/skills/tuff-marketing-languages`), `<film>` is `tuff-marketing-film`'s and `<voice>` is `tuff-marketing-voice-music`'s. The scripts need Node 22.18 or later and ffmpeg; `vision-ocr.swift` needs macOS.

**If `references/` and `scripts/` are not beside this file,** your platform copied `SKILL.md` on its own. They are in the
Tuff Marketing repo checkout (`Tuff-House/Tuff-Marketing`), under `skills/tuff-marketing-languages/`; clone or pull it, and
run the scripts from there.

## When to use

- Starting a Russian, Arabic or other version of a source cut the owner has approved.
- The owner reports "cut-ins", "voice doesn't sync" or "feels sped up" in a language version.
- The owner reports misalignments or missing text in a right-to-left (RTL) version, or a 3D screen shows the old language.
- A take passes WER but a native speaker says it's wrong.
- Slides in another language don't match the film they were cut from.

Not for: the source-language film (`tuff-marketing-film`), or first-time voice casting (`tuff-marketing-voice-music`).

## Already standard: do these, no section needed

| Area | Practice |
|---|---|
| Strings | Per-language JSON keyed by stable ids. Scenes refer to named beats, never raw seconds. Code values are never translated |
| Onsets | Forced alignment (WhisperX, MFA) wherever the language is supported |
| Length | Budget each line to ±10 % of the source. Paid native reviewer. Back-translation for the client |
| Audio | Tashkeel in Arabic TTS input. Every master gets the family's one rule: one linear gain, a true-peak limiter only if that gain would pass the **working** ceiling (the −1.5 dBTP ceiling less the encode headroom, 0.5 dB for AAC), never dynamic loudnorm (`master.py` / `loudness.py master`, −14 LUFS; the gate is the re-measure of the delivered file) |
| Holds | Stretch holds rather than compress motion |
| RTL markup | `dir="rtl"` with logical properties, bidi isolates, locally bundled fonts |
| 3D and files | No Blender text objects for Arabic. Subtitles rendered in Remotion. Versioned file names |

## Terms

| Term | Meaning |
|---|---|
| Read minimum | `tuff-marketing-film`'s rule (timing model §5): max(3.0 s, 1.0 s + 0.4 s × words), plus 1.0 s for a stat card; and every line gets at least 1 s of settle after the voice before any transition |
| Pause | An energy dip of at least 150 ms in a narration clip (`pause: true` in `onset-cuts.mjs` output) |
| Clause | A punctuation-delimited unit of a line (`, . ; : ? !` and the language's own marks, such as Arabic `، ؛ ؟`) |
| Pause anchor | One anchor per pause, at the onset of the next word (the dip's `dipEnd`). Never one at the pause's start and another at its end |
| Hand anchor | `"manual": true`: a beat inside a sentence, placed on its word's measured onset in both clips |

## Pipeline, in order

1. **Gate.** The source cut is owner-approved (hub rule). Then check product truth (next section).
2. **Transcreate** with `tuff-marketing-script`. **Locked lines** are transcreated once per language, approved by the owner, recorded in brand pack §9, and then used verbatim like the source line; never re-transcreate them. Seed the glossary from the product's own locale files, then record it and the banned terms in §9: **`references/glossary-and-wording.md`**. Check each row's beat order against the picture here, while rewording is still free (`references/retiming.md` §7).
3. **Narration** with `tuff-marketing-voice-music`. Keep a `say` text (respelled for the engine) apart from the `show` text (screen and subtitles). Pass `say` as `--text` to `tts-take.mjs` and `check-take.mjs`; `show` goes to the strings table. Ear-check every take: **`references/tts-language-traps.md`**.
4. **Cue file.** Scene spans come from the rows files; word onsets come from forced alignment or prefix/suffix transcripts (`onset-cuts.mjs`). Then add pause anchors and hand anchors. The exact steps, including the renders-only case, are in **`references/retiming.md` §2**.
5. **Retime.** Choose holds-only or a smooth time map (below). `pace-check.ts` must pass, with every WARN read.
6. **Strings, fonts, UI and cards.**
   - `node <skill>/scripts/strings-check.mjs strings/en.json strings/<lang>.json` must print `PASS: 0 missing, 0 unknown, 0 empty`. Then read its untranslated, Latin and unisolated-run lists.
   - Before translations land, `strings-check.mjs strings/en.json --pseudo arabic strings/pseudo.json` writes a stand-in table about 30 % longer. Render with it to find layout breaks.
   - **Font coverage:** confirm the brand's film font has the target script (its subsets, or the `fc-query` line in `references/rtl.md` §5). If it doesn't, the replacement face is an owner question: log it in `owner-questions.md`.
   - Overflow sweep: run `frame-pairs.mjs` on a draft render and look at every pair. In **our own** cards and overlays, fix with a shorter string of the same meaning first, then with a per-language constant. In a label that **reproduces the product UI**, keep the product's wording and fit it with a per-language type size or width (`references/glossary-and-wording.md` §3).
   - Custom lettering engines (handwriting, glyph paths) usually lack the new script. Plan a replacement.
7. **Mirroring (RTL).** Use one mechanism for the whole film, and make and record a decision per scene: **`references/rtl.md`**.
8. **Re-export the localized screens after the last string edit, then render the 3D plates.** Done the other way round, the plates show the old language.
9. **Render** with the stamp check (below). Save a copy of the strings and time map used next to the render.
10. **QA on the rendered master:** the gates in **`references/qa-and-review.md`**.
11. **Independent native-level review** by a named reviewer agent that didn't build the version. After the fixes, resume **that same agent** with `SendMessage` to re-verify. A new agent is not the same reviewer.
12. **Subtitles** (**`references/subtitles.md`**) and the **deck** (below).
13. **Hand-off:** the hub's message plus the language extras (end of this file).

**After replacing any take**, the clip length changed. Re-run onsets, the cue file, `pace-check`, the render, `frame-match` and the hand-anchor checks for that scene.

**The source cut was revised after the language versions were built?** Don't rebuild them and don't patch them by hand: diff the two source cuts, carry the change list into each language, keep the approved takes, re-check the shared flags and per-language state, and prove the change landed in each language's frames. The path is **`references/source-cut-revisions.md`**.

**Native reviewer `TBD` in §9:** follow the hub's owner-not-reachable rule. Log it in `owner-questions.md` and mark the version "written on assumptions". The native-review gate can't pass, and the hand-off says so.

## Product truth: translated UI is a claim

A film that shows the product's screens in Arabic tells the buyer "this works in Arabic".

- Read the language's status in brand pack §9, its claim in §3, and the product docs before building. "Planned" in §3 and "coming soon" in §9 mean the same thing: not live.
- **Live:** go ahead.
- **Not live, or not stated:** stop and ask the owner. **Recommend source-language screens with translated narration and cards.** Other options:
  - translated screens plus an end card "<Language> coming soon";
  - wait for the language to ship.
- In every case, narration and cards never say or imply "now in <language>". The end-card language list follows §9.
- In a mirrored film, source-language screens are pictures: they are flipped back, never shown mirrored.
- Name this decision in the hand-off.

## Retiming: holds-only or a smooth time map

| | Holds-only | Smooth time map |
|---|---|---|
| How | Motion runs at source speed. Only holds and settles grow or shrink to the new clip lengths | Each scene plays its source choreography through a monotone cubic map from target time to source scene time |
| Use when | Every beat sits at a sentence boundary, rows stay within the line budget, and the motion is a few moves with holds between | Beats fall inside sentences, clause order changes, rows grow past the budget, or the motion is continuous (glides, typing, camera drift) |
| Breaks when | A beat must land on a word mid-sentence, or a hold drops below the read minimum | Anchors are automatic only, or are joined by straight lines |
| Picture speed on the render | About 1.0×; holds absorb the difference | About source length / target length |

Smooth-map rules (`<skill>/scripts/time-map.ts`, importable from Remotion):
- **Never join anchors with straight lines.** Speed steps at every anchor, 4–8× at pauses. Viewers call it "cut-ins", and the voice seems out of sync or sped up.
- One pause anchor per pause, at the next word's onset.
- **Pair clauses automatically only when the source and target lines have the same clause count.** When the counts differ, hand-anchor the row.
- **Hand-anchor every beat that falls inside a sentence.** A beat on a word that moved to another clause: pin it with `beatOnWord`.
- The map keeps every stretch within **0.5–1.6× source speed**. It merges anchors whose source gap is under 0.6 s and target gap under 1.2 s, and it prefers dropping automatic anchors to manual ones. Every dropped anchor is reported.
- Sound effects follow the scene clock, not the film clock. Otherwise they fire early in a stretched language.

Checks:
- Before rendering: `node <skill>/scripts/pace-check.ts cues.<lang>.json` prints PASS. An automatic anchor more than 0.5 s off its moment is a mispaired clause: hand-anchor that row.
- After rendering: `node <skill>/scripts/frame-match.mjs source.mp4 target.mp4 [--mirror]` flags no spans. Below 30 % matched frames it exits 3 ("cannot judge"), which is common on films built from holds. Then frame pairs and move sheets (`python3 <film>/scripts/sheet.py move …`) carry the evidence, and the hand-off says so.
- Hand-anchored beats land within ±0.25 s of their words.

## Renders you can trust

A Remotion render bundles `src/` when it starts, so an edit saved after that is silently missing. Language work means many renders and many small edits, so this bites here most.

```bash
touch .render-stamp                                  # immediately before the render
npx remotion render ...                              # bundles now
find src public -newer .render-stamp -type f         # must print nothing
```

- If `find` lists a file, that edit is not in the render. Re-render before anyone reviews it.
- The language switch (an env var or a prop) must reach both the bundle and the render. A composition for the wrong language should throw, not render the source language.
- Copy the strings table and time map used to `<render>.strings.json` and `<render>.map.json`. Findings then bind to what was rendered.

## Shared code and parallel builders

- A language fix in a shared component moves every language, **including the approved source master**. Use a string change or a per-language constant (`CHIP_W[lang]`, offsets, line breaks) instead.
- After any shared change, re-render **every approved master** (source and languages) and diff it against its approved version with `frame-pairs.mjs --regress`. That is a pixel diff that flags any 8×8 block more than 16 grey levels apart (`references/qa-and-review.md` §3), so don't rely on eyes for this check.
- One agent owns shared code. Each language builder edits only its own strings, cue file, beds and plates, in its own worktree, and sends diffs to the owner of shared code.
- Fresh worktrees lack gitignored media (plates, beds, renders). Rebuild, copy or **hard-link** them before the first render, and checksum the copies. A symlink out of the project 404s in Remotion (`<film>/references/render-and-master.md` §4).

## Right-to-left, in brief

- One mirroring mechanism for the whole film, not per-scene direction code. Never set `dir="rtl"` inside an already mirrored tree, or it mirrors twice.
- **Decide mirroring per scene and record it** (scene, mirrored or kept LTR, reason). A 3D stage, a chart with lettering or a logo reveal may stay left-to-right.
- Frames reused from an RTL film (deck, thumbnails) need crop regions mirrored, `x' = W − x − w`, **except in scenes kept LTR**.
- Check the known defect patterns first: text inside a gradient clip vanishing, carets and pointers on the wrong side, labels piling up at one edge, Latin and digit runs reversed, fixed widths overflowing. See `references/rtl.md`.

## QA: the rendered frames, not the DOM

The owner sees frames. Key checks and DOM checks pass while text is missing, clipped or mirrored on screen.

```bash
node <skill>/scripts/frame-pairs.mjs cues.ar.json film-en-v5.mp4 film-ar-v1.mp4 review/ar-v1 \
  --ocr-cmd "swift <skill>/scripts/vision-ocr.swift {img} ar-SA,en-US" --keep "Brewline"   # or --ocr ara+eng (Tesseract)
```

- It writes source|target pairs at 0.15, 0.4, 0.65 and 0.9 of every scene, and `index.tsv` (pair, scene, both times, OCR flags) so every pair can be cited. Without OCR it still writes the index.
- Open every pair at full size. Look for missing, untranslated, clipped, overflowing, reversed or wrongly mirrored text, the wrong font fallback, and stale language on 3D screens.
- The named reviewer agent reviews the pairs and listens through. The brief is in `references/qa-and-review.md` §4.

## Pace per language

Words per second don't carry over between languages. Measure the chosen narrator per language, as the median words/s and characters/s of approved takes, and set that language's ceiling from the measurement. Where a language measures faster, allow a higher ceiling than the source. Give the measured rate to `check-take.mjs --wps`.

## Decks (details in `tuff-marketing-deck`)

- One builder. Strings per language in identical-shape JSON, plus a programmatic shape check.
- Transcreate slides from **the language film's own wording** (its strings and narration), so slides match the screenshots taken from that film.
- Take frames from that language's film, timed in that film. On an RTL film, mirror the crop regions, except in scenes kept LTR.
- **Arabic decks:** mirror every box, layout footers included; `rtlMode` paragraphs; no letter-spacing, no italics; Arial about 1.15× larger. Set the complex-script (`cs`) and `Arab` theme fonts, because the stock theme sets Arabic headings in Times New Roman, which only shows in PowerPoint.

## Hand-off extras

On top of the hub's message:
- the language-status decision and any disclosure;
- the native-review list: locked lines new to this language, product names, anything literal, and every `say` respelling;
- the mirroring decisions table;
- `pace-check` and `frame-match` results; if `frame-match` could not judge, say that the evidence is frame pairs and move sheets;
- open owner questions (font, reviewer), and "written on assumptions" if any gate could not pass.

## Quick reference

| Need | Do |
|---|---|
| Is the language live? | §9 and §3 and product docs. Not live: recommend source-language screens |
| Strings complete? | `strings-check.mjs en.json <lang>.json` prints `PASS: 0 missing, 0 unknown, 0 empty` |
| Word onsets, no aligner | `onset-cuts.mjs`, then transcribe prefixes and suffixes (`references/retiming.md` §6) |
| Time map | `time-map.ts`: merge when the source gap is under 0.6 s and the target gap under 1.2 s; guard 0.5–1.6×; manual anchors win |
| Pace check before render | `node scripts/pace-check.ts cues.<lang>.json` prints PASS |
| Time check on the render | `frame-match.mjs` flags no spans; exit 3 means cannot judge |
| Frame review | `frame-pairs.mjs cues.<lang>.json source.mp4 target.mp4 <new dir> [--ocr-cmd … / --ocr …]` |
| Regression after a shared change | `frame-pairs.mjs cues.identity.json approved.mp4 new.mp4 <new dir> --regress`: no CHANGED |
| Fresh render? | `find src public -newer .render-stamp -type f` prints nothing |
| Latin or digits in RTL text | Wrap the whole run in U+2066 … U+2069 |
| Order of work | Strings final, then screens re-exported, then 3D plates, then render |

## Common mistakes

| Mistake | Fix |
|---|---|
| Translated UI for a language the product lacks | Recommend source-language screens. Never imply it is live |
| Straight lines between time anchors | Smooth map plus pace check, then frame-match on the render |
| A pause given as two anchors (start and end) | One anchor at the next word's onset |
| Auto-pairing clauses when the counts differ | Hand anchors for that row |
| An automatic anchor 2–4 s off, ignored | That is a mispair: hand-anchor the row |
| WER passed, so the take ships | Ear check, then a native listen. Transcribers drop tashkeel and normalise |
| Redrawing takes for a repeated misread | Change the `say` text. Keep `show` correct |
| Reviewing a render that missed edits | Stamp check before any review |
| Widening a shared component for one language | Per-language constant. Pixel-diff every approved master |
| Mirroring every scene by default | Decide per scene and record it |
| 3D plates rendered before the strings were final | Re-export screens, then re-render the plates |
| A fresh agent re-verifies "as the same reviewer" | Resume the named reviewer with `SendMessage` |
| Re-transcreating a locked line for each version | Use the §9 approved wording verbatim |
| A per-language file silently falls back to the source | Confirm each file exists. Make a missing one fail loudly |
