# Retiming a film for another language

Part of `tuff-marketing-languages`. How the picture follows a narration whose lines have different lengths,
pauses and word order, how to build the cue file without guessing, and how to prove on the render that it works.
Terms (read minimum, pause, clause, pause anchor, hand anchor) are defined in `SKILL.md`.

## 1. Pick the model

Decide per film, or per scene when scenes differ:

- **Holds-only** when every beat (a card landing, a tap, a highlight) sits at a sentence or clause boundary, each
  row's new clip stays within the ±10 % line budget, and the motion is a few moves with holds between them.
  Motion plays at source speed. Only holds and settles grow or shrink. Row length = clip + the settle rule of
  `tuff-marketing-film`. If a hold would drop below the read minimum, shorten the line instead.
- **Smooth time map** when any beat falls inside a sentence, when clause order differs (the key word comes earlier or
  later), when rows grow past the budget, or when motion is continuous (glides, typing, camera drift, 3D moves).
  Each scene keeps its source choreography and plays it through a per-scene curve.

Both models keep transition lengths unchanged and never speed the voice.

## 2. Build the cue file, step by step

One cue file per language, read by `pace-check.ts` and `frame-pairs.mjs`:

```json
{"scenes": [
  {"id": "S04", "source": [61.0, 68.5], "target": [66.2, 75.1],
   "anchors": [
     {"source": 1.62, "target": 1.80, "label": "pause 1: next clause 'straight to the bar'"},
     {"source": 3.85, "target": 4.62, "manual": true, "label": "word: bar"}]}]}
```

1. **Scenes are rows.** Take each row's span from the film's rows files (`tuff-marketing-film`): `source` =
   `[startSec, startSec + durationSec]` from the source cut's rows file, `target` = the same row in the language's
   rows file. Rows without narration still get a scene, so the map covers the whole film.
2. **Renders only, no rows file?** Place each narration clip in the rendered master. Write a clips file with a rough
   `at` for each clip (the source row's start × target length / source length is close enough), then run
   `python3 <film>/scripts/vo_sync.py target.mp4 clips.json --search 20`. The clip's start is `at` + the printed
   offset; trust it only when the printed r is 0.5 or more. The row starts at the clip start minus the row's voice
   delay (0.15 s in the film skill's row formula), and ends where the next row starts. The same search on the source
   master gives the source spans. A whole-film envelope cross-correlation, searching each clip after the previous
   one, does the same job when `at` guesses are poor.
3. **Word onsets for every clip**, in both languages: forced alignment, or §6 below.
4. **Clip seconds to scene seconds:** an anchor's value = the row's voice delay (`voStartSec`) + the onset inside
   the clip.
5. **Pause anchors.** For each pause (`pause: true` in `cuts.json`), one anchor at its `dipEnd`, the onset of the
   next word. Never put one at the pause's start and another at its end. A pause longer than 0.6 s then fails to
   merge, the stretch between the two runs at an extreme speed, and `pace-check` fails.
6. **Automatic pairing only when the clause counts match.** Count the clauses of the source and target lines. Equal
   counts: pair the pause that closes each clause with its counterpart, in order. Different counts: no automatic
   anchors for that row, only hand anchors. On a real two-language film, the counts differed in 14 of 22 rows, so
   expect hand-anchoring to be most of the work.
7. **Hand anchors:** every beat inside a sentence, on the measured onset of its word in both clips, `"manual": true`.
8. Run `pace-check.ts` and read every WARN. An automatic anchor more than 0.5 s from its moment is the sign of a
   mispaired clause: replace that row's automatic anchors with hand anchors.

## 3. What `time-map.ts` does with the anchors

1. **Order.** Anchors must be in order in both languages. Manual anchors are placed first, so an automatic anchor
   that clashes with a manual one is dropped, never the manual one. Two clashing manual anchors are a cue-file
   error, and `pace-check` fails on it.
2. **Merge.** Neighbours whose source gap is under 0.6 s and target gap under 1.2 s become one point. When a manual
   anchor is in the group, it sets the point.
3. **Guard.** Rate = source seconds per target second. Any stretch outside 0.5–1.6× loses an inner anchor, an
   automatic one when it can, whichever removal leaves the better worst case. That beat lands a little off its word,
   and the picture keeps an even pace.
4. **Curve.** A monotone cubic (Fritsch-Carlson weights) passes through what is left. Speed changes gradually, never
   in one frame. The inverse is exact (bisection). Outside the scene, under transitions, time runs at rate 1.
5. **Report.** `dropped` lists every anchor the curve does not pass through, with the reason; `offsets` says how
   far each anchor's moment now lands from its word.

**Beats on a word the map can't carry** (the word moved to another clause): store the word's onset in the target
clip and place the beat with `beatOnWord(map, onset, lead)`, where `lead` is how long before the word the beat
starts in the source.

**Sound effects** go on the scene clock (map the event's source second to film time). On the film clock they fire
early wherever the scene is stretched.

**Music bed:** the runtime differs, so the bed is re-fitted (`tuff-marketing-voice-music`). Take its turn and lift points
from the language's hand anchors, not from the automatic map, and confirm the language's beat grid file exists: a
missing one often falls back to the source grid silently.

## 4. Why straight lines fail

A piecewise-linear map gives each stretch between anchors its own constant speed. At a pause that exists in one
language and not the other, neighbouring stretches can run at 0.3× and 2.5×. The step happens in one frame, so a
glide stutters, a card jumps ahead, and viewers report "cut-ins", "voice doesn't sync" or "sometimes it feels sped
up". `pace-check.ts` prints the straight-line map's largest jump next to the smooth map's numbers: 4–8× is typical
at mismatched pauses.

## 5. Verify, in this order

| Check | Tool | Pass |
|---|---|---|
| Map before render | `node <skill>/scripts/pace-check.ts cues.<lang>.json` | PASS, and every WARN read: no speed change above 0.25 within 0.2 s, manual anchors within 0.25 s of their words |
| Map on the render | `node <skill>/scripts/frame-match.mjs source.mp4 target.mp4 [--mirror] --csv frames.csv` | Exit 0. Median speed about 1.0× for holds-only, about source/target length for a full stretch |
| Beat on word | Measured onsets against the frame where each hand-anchored beat lands | Within ±0.25 s |
| Voice placement | `python3 <film>/scripts/vo_sync.py` on the language master, with that language's clips | Its pass rule |
| Speed by eye | `python3 <film>/scripts/sheet.py move <master> <out.png> <from> <to> --every 5` over each flagged span and each heavily stretched scene | No stutter, no jump |

`frame-match.mjs` reads only the two renders. For each language frame it finds the most similar source frame (64×36
grey; `--mirror` also tries the flipped frame for RTL), keeps only clear matches, and fits the local speed. So it
reports the map the render really used, even if someone edited the cue file afterwards. Holds, slow drifts and
re-laid-out scenes give no clear match. **Below 30 % matched frames it exits 3, "cannot judge".** Films built from
UI holds often land at 10–20 %. Then the move sheets and frame pairs are the evidence, and the hand-off says that
frame-match could not judge. `--src-range a:b --tgt-range c:d` narrows it to one scene and its neighbours; give
both ranges the same content.

A cheaper motion check, when the films are frame-comparable: per-frame motion energy of each file, compared at mapped
times. A one-frame spike in the target that the source lacks is a step.

```bash
ffmpeg -i film-ru-v2.mp4 -vf "scale=320:-2,format=gray,tblend=all_mode=difference,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=motion-ru.txt" -f null -
```

**After replacing any take**, the clip length changed. Re-run that clip's onsets, its cue-file rows, `pace-check`,
the render, `frame-match` and the hand-anchor checks.

## 6. Word onsets

Use a forced aligner (WhisperX, MFA) when it supports the language and its output survives a spot check by ear.
When the only transcriber returns plain text with no timestamps, use prefix/suffix transcripts:

1. `node <skill>/scripts/onset-cuts.mjs clip.wav onsets/<clip>` cuts the clip at every energy dip (10 ms RMS under
   30 % of the loud level for at least 30 ms), marks pauses (150 ms or longer), and writes `prefix-NN.wav` (start to
   cut) and `suffix-NN.wav` (cut to end).
2. Transcribe every prefix and suffix. `tuff-marketing-voice-music`'s check-take prints the transcript in its JSON:
   `node <voice>/scripts/check-take.mjs --wav onsets/S05/prefix-03.wav --text "<the line>"`, then read `.transcript`
   and ignore its fit and WER verdicts here. It needs `GEMINI_API_KEY` or `GEMINI_API_KEY_FILE`, as that skill
   says. Any transcriber that returns plain text works.
3. Align each transcript to the script line. Normalise both sides first: case, punctuation, diacritics and tashkeel,
   letter variants (alef and hamza forms, ё/е). Add a transliteration map for names the transcriber writes in Latin,
   and a digit map (numbers written as digits match their spoken words). Count the script words each prefix covers
   (`a`) and each suffix covers (`b`) with a longest-common-subsequence match.
4. With `N` words in the line, a cut where `a + b = N` is a clean boundary before word `a`. A cut where
   `a + b = N - 1` fell inside a word: both halves dropped the partial word, so it is not a boundary.
5. Word `w` starts at the `dipEnd` of the latest clean cut with `a = w`. Word 0 starts at `firstOnset`. Words with no
   clean cut before them sit inside continuous speech: interpolate between known onsets by character count.

Accuracy is about ±0.03 s for a word after a pause and about ±0.15 s inside continuous speech. Prefix-only results
run late on words with internal dips (the transcriber drops the partial word), which is why the suffix check
matters. **Cost:** about 2 calls per cut, roughly 76 calls for one 22-word clip. Run them concurrently and cache by
file hash. **Clean up:** delete the prefix and suffix WAVs once the transcripts are saved (48 clips wrote 379 MB);
keep `cuts.json` and the transcripts.

## 7. Swapped beat order: the one thing a time map cannot fix

A time map is **monotone**: target time only ever moves forward through source time. So it can stretch or
compress the gap between two beats, but it can never swap them. When a row shows beat A then beat B, and the
target language says B's word before A's word, the map has to choose which beat misses its word, and the row
looks wrong in every version of the cue file. On one two-language film, 2 of 24 rows crossed this way.

**Detect it at transcreation, not at retiming.** For every row with two or more word-cued beats, write the
target word order next to the source order; a crossing is visible before any audio exists. `pace-check.ts`
only reports the symptom later (an anchor pair out of order, or a manual anchor the guard keeps dropping),
and by then the take is generated and the rewrite is expensive.

Fix it in this order:

1. **Reword the line so the order matches the picture.** Cheapest and invisible to the viewer, and it keeps
   one beat table for every language. The script skill owns this (its transcreation section). A fronted
   phrase, a different verb or a split sentence is usually enough.
2. **Give that language its own beat order or timing in the scene,** through per-language constants, the way a
   per-language width or line break works: `BEATS[lang]`, or a per-language order for the scene's two moves.
   Never branch the whole scene; branch the table it reads. Re-render **every** approved master afterwards and
   pixel-diff them (`qa-and-review.md` §3), because the scene is shared code.
3. **Reorder the picture for that language** only when the moves are independent and the owner agrees the
   scene reads the same either way. It is a look change, so it goes in `film-decisions.md`.
4. **Leave it and report it.** If the line is locked and the scene cannot branch in the time you have, say so
   in the hand-off, name the rows, and say which beat lands late and by how much. An unreported crossing comes
   back as "the voice is out of sync" from the owner.

A locked line (§1, §9) cannot be reworded for timing. Those rows go straight to step 2.
