# Timing model: the narration is the clock

Part of `tuff-marketing-film`. Read this before you build the rows file, write a scene, re-time a row, add a row
or prepare a film for another language. The scripts named here are in this skill's `scripts/` folder.

`<cut>` below is `tuff-marketing-script`'s cut key, and it carries the language: `hero-en`, `hero-ru`. Every
per-language file uses it, as in `src/script/rows.<cut>.json` and `public/narration/<cut>/manifest.json`.

## 1. Data flow (the engine this skill ships)

```
approved takes  public/narration/<cut>/R1.wav …  ──manifest.py──▶  public/narration/<cut>/manifest.json
script spec  <cut>-script-vN.md  + manifest       ──rows.py──────▶  src/script/rows.<cut>.json
music bed  ──tuff-marketing-voice-music beat-grid.py --json──▶  src/music/grid.<cut>.json
rows + manifest + grid (+ language maps)  ──time.ts makeClock()──▶  the helpers every scene uses
```

- **The rows file is the single source of truth** for its cut. `rows.py` reads the spec's row lines
  (`| **R<n>** m:ss-m:ss | "narration" [n] | cards | picture |`) and writes, per row: `id`, `startSec`,
  `durationSec`, `specDurationSec`, `startFrame`, `durationFrames`, `voStartSec`, `vo`, `words`, `cards`,
  `visuals` and `clipSec`. A number copied out of the rows file into a scene is a bug.
- **Without a rows file, STOP.** Nothing can be timed, and the QA spans and narration sync can't be judged.
- **The manifest** holds each take's file and its length, measured by decoding (`manifest.py`), never taken
  from a header or a word count.
- **Row length:** the spec's row length is the visual minimum. With narration, a row needs at least
  `voStartSec + clip + tail`: a 0.15 s voice delay plus a 0.85 s tail, so every row ends at least 1 s after
  its voice. `rows.py` fails on a row that doesn't fit. `--fit` grows the row to the whole second instead.
- **Overrides** (`--overrides`, `{"R7": 0.5, "R3": -0.5}`) move seconds between rows and **must sum to
  zero**, so the runtime holds. Every donor row must still fit its own clip.
- A clip that doesn't fit is fixed by an override, a grown row the owner accepts, or a trim the script owner
  approves. **Never by speeding up or time-stretching the voice.**
- **Narration lives at the film's root:** one audio element per row at `startSec + voStartSec`, not inside
  the scenes. A transition can then never clip or double a sentence.
- **The runtime is exact:** `rows.py` rounds every boundary to a frame, so the rows total × fps is the
  rendered video's frame count. That is what `check_render.py --expect-sec` compares.

## 2. The scene clock (`time.ts`)

Copy `scripts/time.ts` into the film's `src/` and build one clock per bundle:
`makeClock({rows, manifest, grid, sourceRows?, maps?, beats?})`. Write every scene **once, as a pure
function of its own seconds on the source-language line**. A language version then adds only per-row maps and
never touches choreography.

| Helper | Returns | Use for |
|---|---|---|
| `rowStart(id)`, `rowEnd(id)`, `voEnd(id)` | film seconds | layer in and out times, the settle rule |
| `cutInto(id)` | film seconds | when the row's layer arrives: never before the previous voice ended + 1 s; on a beat within 0.12 s of the row's start |
| `beat(sec, max = 0.25)` | film seconds | the nearest music beat within `max`, else `sec` |
| `sceneT(t, id, next?)` | scene seconds | the scene's clock at film second `t` (`next` for a scene that runs across two rows) |
| `svo(id, clipSec)` | scene seconds | a moment `clipSec` into the source clip ("the word *orders*, 1.8 s in") |
| `sceneBeat(id, key, srcSceneSec, lead)` | scene seconds | a beat on one named word whose place differs by language (`beats[id][key]` = its onset in this language's clip) |
| `sceneAt(id, sceneSec, next?)` | film seconds | the sound effect that marks a scene event |
| `filmCards(cards)` | film seconds | card times for the card-hold check |

- **No raw film-second literal in a scene.** It lands on the right word in one language only.
- **Keep card times in one table that the scenes read:** `src/cards.ts` exports
  `CARDS: {row, text, settled, leaves, stat?}[]` in scene seconds. The card-hold check exports the same table
  through `filmCards()`, so it measures what the film shows (`qa-gates.md`, gate 2).
- **Sound effects follow the scene clock** (`sceneAt`), not the film clock. On the film clock they fire early
  wherever a language stretches the row.
- `time.ts` is erasable TypeScript: Remotion bundles it, and Node 22.18+ runs it directly for QA exports.

## 3. Beats

- Measure the bed's grid with `tuff-marketing-voice-music`'s `beat-grid.py --json`. Every cut and runtime gets
  its own grid, because the bed is re-cut to each length.
- Big moments land on downbeats: the lock-up, a reveal, the turn into the closing. Other visual events may move
  up to ±0.25 s to the nearest beat. **The narration never moves.**
- **A loader that can't find this cut's grid must fail, or log loudly.** A silent fallback to another cut's
  grid puts every beat off the music.

## 4. Language versions

`tuff-marketing-languages` owns the method; the film supplies the clock. In outline:

- Word onsets for anchors come from that skill's `scripts/onset-cuts.mjs` (or a forced aligner).
- Per-row maps come from its `scripts/time-map.ts` (`buildSceneMap(sourceRow.durationSec, targetRow.durationSec,
  anchors)`, anchors in seconds from the row's start): a
  monotone cubic with anchors closer than 0.6 s merged, and every stretch held within 0.5–1.6× of source
  speed. **Don't keep a second copy of that code in the film.** Pass the maps to `makeClock({maps})`.
- Its `scripts/pace-check.ts` must pass before every render of the language. Its threshold: **no speed change
  above 0.25 within 0.2 s**, and no hand anchor more than 0.25 s off its word. A piecewise-linear map fails
  it: it jumps speed at pauses, and viewers see the jumps as "cut-ins".
- Hand-anchor every beat that falls inside a sentence, and pass its onset in `beats` for `sceneBeat`.

## 5. Read minimum

**Read minimum** is how long a card must stay readable, measured from the moment its last word has settled to
the moment it starts to leave:

> read minimum = max(3.0 s, 1.0 s + 0.4 s × words), plus 1.0 s for a stat card (its source line is read too)

So a card of five words or fewer needs 3.0 s, and a seven-word card needs 3.8 s. Words are counted with
`tuff-marketing-script`'s rule: a whitespace token containing a letter or a digit. `card_holds.py` applies
this formula, and `tuff-marketing-languages` uses the same term. A card that comes up short is fixed by
holding it longer or landing it sooner, **never by cutting the settle after the voice.**

## 6. Adding or changing a row

Everything downstream keys on row ids: manifests, maps, scene tables, span kinds, beat lists and the bed's
turn and lock rows.

- **Once a film build exists, ids are frozen.** A new row gets **the highest id ever used + 1**, placed by its
  start time. A retired id is never reused. Never renumber.
- Add the row to the scene table with its in and out transition kinds. A carry cut needs the incoming scene to
  draw the outgoing element on the same frame. **Check the boundary frame** for two copies of an element or an
  empty frame: `cutInto` snaps to a beat, so the boundary moves by up to 0.12 s.
- Rebuild the manifest and rows for every language, add the row to every language's anchors, re-cut the bed
  for the new runtime and measure its new grid.
- Update every table keyed by row, such as `qa/span-kinds.json`, and check the new row's card holds.

## 7. Silent fallbacks

A loader that falls back to the source language when a file is missing keeps the composition opening, but it
hides missing work: rows, manifest, grid, maps, plate or screen textures. Make each loader log which cut's
file it used, and read that log before a full render.
