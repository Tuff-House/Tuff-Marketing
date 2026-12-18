# QA and review of a language version

Part of `tuff-marketing-languages`. `tuff-marketing-film` owns the general render gates (duration, loudness, black
frames, motion pops, VO sync, contact sheets). This file adds what a language version needs on top. Every gate
passes before the owner sees anything, or the hand-off names the gate that could not pass and why.

## 1. Gates, in order

| # | Gate | Pass |
|---|---|---|
| 1 | `node <skill>/scripts/strings-check.mjs strings/en.json strings/<lang>.json` | `PASS: 0 missing, 0 unknown, 0 empty`; its untranslated, Latin and unisolated-run lists read and resolved |
| 2 | Every per-language file exists (rows, cue file, beat grid, strings, plates) | Nothing silently fell back to the source language |
| 3 | `pace-check.ts` on the cue file | PASS, every WARN read |
| 4 | Render stamp: `find src public -newer .render-stamp -type f` | Prints nothing |
| 5 | The film skill's gates on the language master, with this language's clip list | Their pass rules |
| 6 | `frame-match.mjs source target [--mirror]` | Exit 0; or exit 1 with each span checked on a move sheet and explained; or exit 3 (cannot judge), noted in the hand-off, with gate 7 and move sheets as the evidence |
| 7 | `frame-pairs.mjs`, every pair viewed at full size | Every OCR flag resolved; every defect seen is on the findings list |
| 8 | Regression after any shared-code change: every approved master (source and languages) | `frame-pairs.mjs --regress`: no CHANGED pair, or each one accepted by the owner |
| 9 | Independent native-level review by the named reviewer, then re-verification by the same agent | Every finding fixed, or deferred by the owner |
| 10 | Human native reviewer's list (brand pack §9) | Sent, and their changes in before the final render. Reviewer `TBD`: logged in `owner-questions.md`, version marked "written on assumptions", gate open |

## 2. The frame sweep

```bash
node <skill>/scripts/frame-pairs.mjs cues.ar.json film-en-v5.mp4 film-ar-v2.mp4 review/ar-v2 \
  --ocr-cmd "swift <skill>/scripts/vision-ocr.swift {img} ar-SA,en-US" --keep "Brewline,QR"
```

- Pairs sit at 0.15, 0.4, 0.65 and 0.9 of every scene; add `--fractions` for long scenes. The source moment comes
  through the scene's time map, so both halves show the same beat.
- `index.tsv` lists every pair (pair id, scene, fraction, source and target seconds) so findings can cite it, with
  or without OCR.
- **OCR:** `--ocr ara+eng` uses Tesseract (`ara`, `rus`, `heb`, `fas` packs). On macOS without Tesseract use
  `--ocr-cmd` with `vision-ocr.swift` (Apple Vision; `swift <skill>/scripts/vision-ocr.swift --list` shows its
  languages; compile it once with `swiftc` for long runs). With no OCR at all, look at every pair and cite pairs by
  id from `index.tsv`.
- OCR flags in `index.tsv`:
  - `MISSING`: the target shows under half the source's words;
  - `SAME`: a word identical in both frames, maybe untranslated;
  - `LATIN`: a Latin word in a non-Latin target.
  They say where to look first. OCR can't see clipped, mirrored, misplaced or wrong-font text, so every pair still
  gets eyes.
- A contact sheet of the pairs, for a first pass (the glob matches only pair files):
  `ffmpeg -pattern_type glob -i 'review/ar-v2/*-[0-9][0-9].png' -vf "scale=1920:-2,tile=1x6" review/ar-v2-sheet-%02d.png`.
- Video-understanding models give useful layout and readability hints, but they misjudge sync and fast motion. Use
  them as hints only.

**What to look for in every pair:**
- text missing or invisible;
- source-language text left over: in the UI, on 3D screens, in chart labels, in alternate states such as hover and
  toast;
- text clipped, overflowing or squashed;
- Latin and digit runs reversed;
- carets, pointers and labels on the wrong side;
- icons mirrored that shouldn't be, or not mirrored when they should be;
- the wrong font face mid-line;
- a scene kept LTR that got mirrored, or the reverse;
- stale language on a 3D plate.

## 3. Regression after a shared change

A change outside the language's own files can move every approved master. After one, re-render each approved master
(source and every language) and diff it against the approved file:

1. Make `cues.identity.json` from that master's cue file: copy each scene's `source` span into its `target` (for the
   source master use the source spans for both) and drop the anchors.
2. `node <skill>/scripts/frame-pairs.mjs cues.identity.json approved-v5.mp4 recheck.mp4 review/regress-en --regress`
3. Pass: no `CHANGED` in `index.tsv`. It flags a pair when any 8×8 block differs by more than 16 grey levels
   (`--block-max`). Measured: identical renders give 0, re-encoding at a different quality gives about 11, a faint
   24×12 box gives 32. Whole-frame SSIM is printed too, but it misses small changes: that faint box still scores
   0.9999.

Any CHANGED pair is a regression until the owner accepts it.

## 4. The independent reviewer

A fresh agent that did not build the version, with native-level command of the language, spawned **with a name**
(for example `reviewer-ar`). Its brief contains, in order:

1. **Role:** reviews the `<lang>` version against the approved source cut; reads and hears `<lang>` natively.
2. **Inputs:** paths to the source master, the language master, the pairs folder and `index.tsv`, the strings table,
   brand pack §9 (glossary, banned terms), the mirroring decisions table, and the cue file with hand anchors.
3. **Task:**
   - inspect every pair at full size;
   - listen through the language master once;
   - check each hand-anchored beat against its word (±0.25 s);
   - check wording against the glossary and for the trap types in `glossary-and-wording.md`.
4. **Output:** `review/<lang>-vN/findings.md`, one line per defect: pair id or film time, region of the frame, what
   is wrong, likely cause, proposed fix. Wording issues come with the suggested native wording.
5. **Re-verify:** after the fixes, resume the same named agent with `SendMessage` (new render path, new pairs
   folder). It checks the new render against its own list and marks each line fixed or open. A newly spawned agent
   is not the same reviewer: it lacks the list's context and re-reviews from scratch.

Findings name the exact render file. If the render fails the stamp check, the review waits for a fresh render.

## 5. Typical order of fixes

Fix by component, not by occurrence: one defect pattern usually repeats wherever the component appears (see
`rtl.md` §4). Then fix strings (overflow, wording), then anchors (sync). Re-render once and re-run gates 3–9.
