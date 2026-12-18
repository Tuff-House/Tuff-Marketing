# QA gates

Part of `tuff-marketing-film`. **Every gate passes before the owner sees anything.** Run them on the master
(after loudness), not on the unmastered render. The scripts need Python 3.8+ and ffmpeg (no ffprobe); set
`FFMPEG=/path/to/ffmpeg` if it isn't on `PATH`.

**No rows file, no verdict.** Spans, clip places and card times all come from the rows file and the manifest
(`timing-model.md` §1). Without them, STOP. A wide `vo_sync.py --search` can locate clips for diagnosis, but a
located time is never the expected time.

## Inputs

```sh
python3 scripts/qa_inputs.py src/script/rows.<cut>.json public/narration/<cut>/manifest.json out-dev/qa-<cut> \
  --kinds qa/span-kinds.json
```

This writes `spans.json`, `clips.json` and `mix-spans.json`. `qa/span-kinds.json` holds one kind per row id;
a row not listed counts as `ui`:

`{"R1": "type", "R4": "ui", "R9": "hold", "R10": "end", "R7": {"kind": "hold", "black": true}}`

The kinds are `ui` (an app screen is the subject), `type` (kinetic type or number cards), `hold` (a hold the
script designs) and `end` (the end card). `"black": true` marks a designed dark frame.

## Gate 1: script and strings

- The script checks (words per second, clip fit, claims) belong to **tuff-marketing-script** (`check-spec.mjs`).
  Run them for the cut being rendered.
- Every on-screen string equals the script's cards or the language's string table. Components and scenes hold
  no copy, so `grep` the scene files for string literals that look like copy.
- String tables are complete for the language. **Read the checker's count, not its exit code:** some checkers
  exit 0 with keys missing.

## Gate 2: numbers on the master

| Check | Command | Pass |
|---|---|---|
| Duration, loudness, black, freeze, flash | `python3 scripts/check_render.py <master> --spans <qa>/spans.json --expect-sec <rows totalSec>` | `PASS check_render` |
| Narration sync | `python3 scripts/vo_sync.py <master> <qa>/clips.json` | every clip found (r ≥ 0.5) within 30 ms of its place |
| Card holds | `python3 scripts/card_holds.py <qa>/cards.json` | every card readable for its read minimum |
| Motion pops | `python3 scripts/motion_pops.py <master>` | every pop is an allowed pop (below) |
| 3D plate drops | `python3 scripts/layer_drops.py <master> <from> <to> <label>`, per plate | no interior drops |

- **Duration:** `--expect-sec` is the rows file's `totalSec`. The rows total equals the video frames ÷ fps
  exactly. The container can run longer because of an audio tail, so the script compares the video.
- **Freeze:** each whole freeze is judged against the **strictest** kind it touches: `ui` 1.5 s, `type`
  3.0 s, `hold` 3.5 s. Only time inside an `end` span is exempt, so a still that runs across a row boundary
  can't pass by being split. **Every freeze FAIL needs a look on a move sheet:** small-area motion (a clock
  hand, a caret) can read as a freeze on the full frame. To re-check one, run again with `--crop x,y,w,h` on
  that moving content and read only that freeze's line. The crop applies to the whole film, so empty areas
  freeze elsewhere.
- **Flash:** the largest frame-to-frame jump in mean luma (160×90, 0–255) is at most 40. More than three jumps
  above 20 within one second is a warning. To fix one, ramp the backdrop over at least 8 frames and keep the
  content's cut.
- **Black:** any black segment of 0.1 s or more fails, unless it is within 1 s of either end or in a span marked
  `black`.
- **Sync is measured from the waveform**, never judged by eye or by a model. `vo_sync.py` cross-correlates each
  clip's 10 ms envelope with the mix. A clip it can't find shows as "not found (best r …)", not as an offset.
  For a single word, find its onset (`tuff-marketing-languages`' `onset-cuts.mjs`, or 20 ms RMS windows and the
  first window above the noise floor) and compare it with the beat's frame.
- **Card holds:** export card times from the scene timeline with `time.ts` `filmCards()`, never from memory:

  ```ts
  // qa/cards.ts: node qa/cards.ts > out-dev/qa-<cut>/cards.json  (Node 22.18+)
  import {makeClock} from '../src/time.ts';
  import {CARDS} from '../src/cards.ts';  // the same table the scenes read: {row, text, settled, leaves, stat?}
  // rows, manifest (and maps for a language) loaded as the film loads them
  console.log(JSON.stringify(makeClock({rows, manifest}).filmCards(CARDS)));
  ```

  Without a timeline table, read `settled` and `leaves` off move sheets, and say so in the hand-off.
- **Allowed pops:** a scripted hard or carry cut, or a scripted discrete change (a counter tick, a caret blink,
  a tap). Each one is confirmed on a move sheet. Every other pop is a defect until a move sheet shows it isn't.
- **Plates:** the window is the first to the last frame with the plate fully in, read off a move sheet.
  `layer_drops.py` reports build-in and build-out edge frames separately, as hints, and fails only on interior
  frames.

## Gate 3: sheets and a listen

- A **contact sheet**: `python3 scripts/sheet.py contact <master> out-dev/<name>-vN-contact.png --rows
  src/script/rows.<cut>.json [--width 384]`. That gives one tile per 2 s and at least one per row. The lead
  opens it at full size to check layout, glitches, continuity and anything that must never be in frame.
  **Copy is read from the gate-4 full-size frames, not from the sheet.**
- A **move sheet** over every new or changed move, every pop and every freeze FAIL:
  `python3 scripts/sheet.py move <master> out-dev/<name>-vN-<row>-move.png <from> <to> --every 5`. Look for
  hitch frames, a doubled element at a carry cut, an empty frame, and blur that doesn't follow the speed.
- **A full-speed watch and listen of the master, with sound.** The tuff-marketing hand-off rule applies: an agent
  that can't listen says so and asks the owner for the listen-through. It never reports the listen as passed.

## Gate 4: independent frame review

This gate catches what automated QA misses: misaligned crops, a label off its device, a beat on the wrong word,
text too small to read, copy that differs from the cards.

1. Give the review to a **fresh agent that did not build the film.**
2. It pulls full-size frames at **0.15, 0.4, 0.65 and 0.9 of every row**. For a language version, it pulls
   matched source | target pairs (`tuff-marketing-languages`).
3. It reads every card and label against the script, measures beat-versus-word sync (pass ±0.25 s) and the
   pace of each move, and checks text sizes against the look's minimums.
4. It writes `out-dev/<name>-vN-review/findings.md`, one line per finding: time, crop, cause, fix, severity.
5. After the fixes, **the same reviewer re-verifies the new render against its own list**, closing or
   reopening each line.

## Gate 5: model video critique (optional)

A video-understanding model is useful **for layout and readability hints only**. It misjudges audio-video sync
(it has placed a word 3 s from its true onset) and 60 fps motion (it has reported missing motion blur that the
frames show). Check any sync or judder claim against gates 2 and 3 before you change a timing.

## Reading failures

| Symptom | Likely cause | Where to look |
|---|---|---|
| A fix you made isn't in the render | the edit landed after the bundle started; the language variable wasn't set at bundle time; the render ran in another worktree or clone; a loader fell back silently | `render-and-master.md` §2 |
| Speed jumps or "cut-ins" in a language version | piecewise-linear map, or unmerged pause anchors | `timing-model.md` §4 |
| SFX early in one language only | the SFX sit on the film clock | `timing-model.md` §2 |
| Every beat slightly off the music | a missing beat grid fell back to another cut's grid | `timing-model.md` §3 |
| Many freezes on still UI holds | real holds longer than the kind allows, or small-area motion | move sheet, then `--crop` |
| Plate missing in one still | still-render flake | `3d-plates.md` §4; scan the video |
| The old 3D shot appears | wrong or unknown plate mode | `3d-plates.md` §1 |
| Soft gradients banded during moves | additive motion-blur stacking | `transitions-and-motion.md` §5 |
| A glow flickers on every word | raw voice envelope | `transitions-and-motion.md` §6 |
| A render fails with "Failed to fetch" | fonts loaded over the network | vendor the fonts |
