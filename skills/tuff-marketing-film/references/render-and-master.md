# Render and master

Part of `tuff-marketing-film`. Read this before any full render, and before you master or deliver a file.

The tuff-marketing rules apply throughout: versioned names, never delete or overwrite a finished render, open
the file for the owner without auto-playing it, and source language first.

## 1. Settings

| Setting | Value |
|---|---|
| Video | 1920×1080, 60 fps, H.264 High, CRF 16, yuv420p, `--concurrency=4` (tune to the machine) |
| Language | if the language is picked by an environment variable at bundle time, set it at bundle **and** render time, one language per bundle |
| Names | `out/<film>-<cut>-vN.unmastered.mp4` → master `out/<film>-<cut>-vN.mp4` (`<cut>` carries the language, as in `hero-en`); QA files and sheets named to match |
| Scratch | previews, proofs and review stills go in `out-dev/`, never in `out/` |
| Master | one gain, plus a true-peak limiter only when needed (`master.py`), video stream copied, AAC 256k at 48 kHz; target from the brand pack's mix section or tuff-marketing-voice-music (default −14 LUFS, ceiling −1.5 dBTP) |

```sh
# preview a range (frames at 60 fps)
npx remotion render src/index.ts <Comp> out-dev/preview-<rows>.mp4 --frames=2400-3000 --concurrency=4
# full render
npx remotion render src/index.ts <Comp> out/<film>-<cut>-vN.unmastered.mp4 --concurrency=4 --crf=16
```

## 2. Before a full render

1. No other heavy job is running: `pgrep -fl "remotion render"` and `pgrep -fl -i blender` print nothing,
   or memory pressure is normal.
2. There are at least 3 GB free on the output disk (`df -h .`).
3. Fonts are vendored locally, so nothing is fetched at render time.
4. Every per-language file the loaders need exists (rows, manifest, beat grid, time map, plates). Read the
   loaders' log of which file each one used.
5. The `-vN` name is unused.
6. Stamp the source **just before** starting:

```sh
touch out-dev/.render-stamp && npx remotion render ...
# after the render:
find src public -newer out-dev/.render-stamp -type f
```

**The render bundles `src/` when it starts.** Any edit saved after that, even seconds later, is missing from
the output. If `find` prints a file, that edit is not in the render: re-render under the next `-vN`.

A fix that is missing from a render has one of four causes. Check them in this order:
1. **The edit landed after the bundle started:** the stamp check above.
2. **The language variable was not set at bundle time:** the bundle built the source language, or the last
   language set. Set it on the same command line as the render.
3. **The render ran in another worktree or clone,** which has the old code, or none of the ignored media.
   Print `pwd` and `git rev-parse HEAD` in the render log.
4. **A loader fell back silently** to another cut's file (rows, manifest, grid, map, plate). Read the loaders'
   log of which file each one used.

Render full films by hand, one command per film and one at a time per machine. A scripted loop of full renders
can't be stopped cleanly and starves everything else on the machine.

## 3. Master

```sh
python3 scripts/master.py out/<film>-<cut>-vN.unmastered.mp4 out/<film>-<cut>-vN.mp4 --spans out-dev/mix-spans.json
python3 scripts/check_render.py out/<film>-<cut>-vN.mp4 --spans out-dev/spans.json --expect-sec <rows totalSec>
```

The Tuff Marketing family masters one way (`tuff-marketing-voice-music` uses the same method):

1. Measure the integrated loudness I and the true peak TP.
2. Set gain = target − I.
3. If TP + gain is at or under the ceiling, apply the gain and stop.
4. Otherwise apply the gain and then a true-peak limiter: upsample to 192 kHz, `alimiter` at the ceiling
   − 0.3 dB (attack 5 ms, release 50 ms, auto-level off, latency compensation on), then resample to 48 kHz.
   Without latency compensation the limiter delays the audio by about 5 ms.
5. Re-measure. It FAILS if TP is over the ceiling or I is more than 0.5 LU off target. −1.46 dBTP against a
   −1.5 ceiling is a FAIL.
6. It reports the limiter's peak reduction. **Above 6 dB, rebalance the mix instead** (tuff-marketing-voice-music). An approved
   film took 3.8 dB with every gate passing.
7. With `--spans`, it reports voice-minus-music loudness before and after, and FAILS if that moves more than
   1 LU. Mix spans are `{"from", "to", "kind": "voice" | "music"}`: voice = each clip's place, music = rows
   with no narration. Build them from the rows file and manifest (`qa-gates.md`).

- **Never use dynamic loudnorm on a mix.** It changes the voice-to-music balance over time. In the voice skill's
  test, a dynamic master cut the voice's lead over the music-only stretches from 10.8 LU to 2.6 LU.
- Mix in Remotion at natural levels, render, then master. Remotion has no limiter.
- Keep the `.unmastered.mp4` beside the master. A failed master is kept too; master again to the next `-vN`.

## 4. Media that isn't stored in git

Plates, music beds, renders, proofs and review stills are large and regenerable. Keep them out of git, and
keep a README table, one row per kind of media, so any machine can rebuild them:

| Media | Path | How to regenerate |
|---|---|---|
| 3D plates (ProRes 4444 + alpha) | `public/plates/<shot>-<cut>.mov` | the exact plate-script and encode commands (`3d-plates.md`), per shot and cut |
| Music beds | `public/music/bed-<cut>.wav` | the bed tool's exact command with cut and runtime (tuff-marketing-voice-music) |
| Renders, proofs, stills | `out/`, `out-dev/` | the render commands above |

- **Store approved narration takes durably,** in git or backed-up storage. TTS takes are not reproducible: the
  same prompt gives a different read.
- **A git worktree or a fresh clone has none of the ignored media.** Rebuild it from the table, or work in the
  main checkout. On macOS, `cp -cR` makes an APFS clone of a checkout, media included, almost instantly and
  without doubling disk use.

## 5. Delivery

- Open the master for the owner with `open <path>`. Never auto-play audio auditions.
- Ship subtitles with each master (tuff-marketing-languages makes them, along with a burned-in captioned cut
  for muted social autoplay).
- The hand-off message follows the tuff-marketing shape. Add the runtime, the loudness readings and the gate
  results.
