# Updating existing language versions after a source-cut revision

Part of `tuff-marketing-languages`. The source cut was approved, its language versions were built, and then the
owner changed the source: a reworded row, a new screen, a feature gate flipped on. This is the update path.
Rebuilding each language from scratch throws away approved takes and native review; patching each language by
hand misses one of them. Carry the diff, and prove the diff landed.

## 1. Diff the two source cuts first, and write the change list

Before touching a language, write one change list keyed by row id, from the files, not from memory:

| Source of truth | What to diff |
|---|---|
| Rows file (`rows.<cut>.json`) | row ids added, retired, reordered; `startSec`, `durationSec`, `voStartSec` |
| Script spec | narration text, cards, source lines, the end card |
| Strings table | keys added, removed, re-valued (a changed **value** under the same key is the easy case to miss) |
| Scene code | new or newly enabled modules, changed beats, changed per-language constants |
| Media | re-exported screens, new plates, a new bed |

For each row: unchanged · text changed · timing changed · picture changed. A row that only moved in time needs no
new take; a row whose words changed needs one.

## 2. Carry only what changed

- **Transcreate only the changed lines.** Locked lines already approved for this language in §9 are reused
  verbatim, even when the source line around them moved.
- **Keep every approved take** whose words did not change, and keep its onsets and cue-file row. Replacing a take
  the owner approved is a swap, not an update (`tuff-marketing-voice-music`).
- **Re-time only the touched rows,** then re-run `pace-check.ts` on the whole cue file: a row's new length moves
  the rows after it.
- **Subtitles are regenerated whole,** for every language, because every cue after a changed row has moved.
- A row whose words changed goes back through the full per-take stack: fit, WER, ear check, native listen.

## 3. Re-check the shared state, not only the words

This is where an update breaks a language that nobody touched.

- **A feature gate or flag that flips in shared code moves every language.** On one film the gate that enabled an
  extra product screen stripped the state styling out of that screen in all three non-source languages at once,
  while the source language rendered correctly, because the component compared the **drawn** label against a
  source-language literal.
- Grep every newly enabled or newly shared module for comparisons against a source-language string
  (`=== 'Done'`, `== "Start"`, a switch on a label) before building another language with it. Read the flag from
  the source-language table by index instead, so the source render stays byte-identical.
- Re-check each language's own state: per-language constants, widths, line breaks, type sizes, cue maps, beat
  grids, fonts for any new glyphs, and whether a new module has a table for this language at all.
- A per-language file that is missing must fail loudly. A silent fallback to the source language is the defect
  this step exists to catch.

## 4. Prove the change is in each language

A build that succeeded is not evidence. Per language, per changed row:

1. The language's strings table holds the new value (`strings-check.mjs`, then read the untranslated list).
2. The rendered frame shows it: a still from the changed row, read by eye, at full size.
3. `frame-pairs.mjs --regress` against that language's previously approved master shows **CHANGED only in the
   rows on the change list**. A changed block anywhere else is a regression from shared code.
4. The master's runtime and loudness match the new rows total (the film skill's `check_render.py --expect-sec`).

## 5. Order and naming

Strings final → screens re-exported → 3D plates → render → master → subtitles → QA → native re-review of the
changed rows only. New `-vN` for every language that was re-rendered, even one whose words did not change: a
shared fix moved it too. Say in the hand-off which languages were re-rendered and why, and keep the change list
beside the renders.
