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
| Master | one gain, plus a true-peak limiter only when needed (`master.py`), video stream copied, AAC 256k at 48 kHz; target from the brand pack's mix section or tuff-marketing-voice-music (default −14 LUFS, ceiling −1.5 dBTP, 0.5 dB of that kept as encoder headroom) |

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

**One full render at a time per machine.** Start each one by hand, or queue several in one script that runs them
**serially** — allowed only if that script checks every exit code, stops at the first failure, and gives you a
clean way to cancel between renders (§5). A loop that fires the next render whatever the last one did cannot be
stopped and starves everything else on the machine.

## 3. Master

```sh
python3 scripts/master.py out/<film>-<cut>-vN.unmastered.mp4 out/<film>-<cut>-vN.mp4 --spans out-dev/mix-spans.json
python3 scripts/check_render.py out/<film>-<cut>-vN.mp4 --spans out-dev/spans.json --expect-sec <rows totalSec>
```

The Tuff Marketing family masters one way (`tuff-marketing-voice-music` uses the same method):

1. Measure the integrated loudness I and the true peak TP.
2. Set gain = target − I.
3. Take the encoder's headroom off the ceiling: the **working ceiling** is the ceiling minus
   `--encode-headroom` (0.5 dB by default for an AAC output, 0 for PCM). A lossy encode writes a higher true
   peak than the waveform it was given, and the delivered file is what has to meet the ceiling.
4. If TP + gain is at or under the working ceiling, apply the gain and stop.
5. Otherwise apply the gain and then a true-peak limiter: upsample to 192 kHz, `alimiter` at the working
   ceiling − 0.3 dB (attack 5 ms, release 50 ms, auto-level off, latency compensation on), then resample to
   48 kHz. Without latency compensation the limiter delays the audio by about 5 ms.
6. Re-measure **the output file**. It FAILS if TP is over the ceiling or I is more than 0.5 LU off target.
   The gate reads ffmpeg `ebur128`'s summary, and that summary is printed to **one decimal**, so that is the
   resolution of the comparison: a peak measured −1.459916 by `astats` is reported `-1.5` and passes a −1.5
   ceiling, while −1.439932 is reported `-1.4` and fails (checked on synthetic tones with this ffmpeg). Read a
   result inside 0.1 dB of the ceiling as *on the line*, not as headroom, and leave margin instead of arguing
   about the second decimal.
7. It reports the limiter's peak reduction. **Above 6 dB, rebalance the mix instead** (tuff-marketing-voice-music). An approved
   film took 3.8 dB with every gate passing.
8. With `--spans`, it reports voice-minus-music loudness before and after, and FAILS if that moves more than
   1 LU. Mix spans are `{"from", "to", "kind": "voice" | "music"}`: voice = each clip's place, music = rows
   with no narration. Build them from the rows file and manifest (`qa-gates.md`).

**Why the headroom exists.** Measured with ffmpeg 7.1 on WAVs limited to −1.8 dBTP: the 256k AAC encode came
back 0.0–0.2 dB higher on bed-and-transient material and up to 1.1 dB higher on square-edged transients; 128k
more again. So a master aimed at exactly −1.5 lands above it, which is where delivered masters at −1.2 and −1.3
dBTP come from — including any pipeline that sets the ceiling with `loudnorm=…:TP=-1.5` and then encodes to
AAC. **Whatever sets the ceiling has to account for the encode after it.** The headroom only buys a first-try
pass; step 6 re-measures the delivered file and is the real gate. On a hostile signal the headroom has to go
past 1 dB, and not monotonically, so when the FAIL line names one, raise it again if the FAIL repeats. And if
anything re-encodes the audio downstream (a subtitle burn-in, a platform transcode), the master is no longer
the delivered file: copy the audio stream (`-c:a copy`), or measure again.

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
- **Copy or hard-link that media into the worktree. Never symlink it.** Remotion's asset server answers
  `public/` requests from the project, and a `public/` file that is a symlink pointing outside it 404s:
  "requested path could not be found", in every language, for every frame that uses the asset. A **hard link**
  to the same inode fixes it with no copy and no extra disk, as long as both paths are on one filesystem
  (`ln <source> <worktree>/public/plates/<shot>.mov`); otherwise copy.
- **Verify the copies before the render,** not after: `sha256sum` (or `shasum -a 256`) each file against the
  source and compare, and check the sizes are non-zero. A truncated plate renders as a black hole in one shot
  and costs the whole render.

## 5. Long renders

A full film at 60 fps is tens of minutes of machine time. Treat each one as a job, not a command.

- **Run it detached, with a log and a completion marker.** A render started in the foreground of an agent
  session dies when the session ends, after an hour of CPU, with nothing to show. Backgrounding it with a bare
  `&` is not enough: the job stays a child of that shell, still holds its terminal, and goes down with it.
  Write a small script per render that logs and writes a marker when it is done, **detach** it from the
  session, and poll the marker.

```sh
# render-<cut>-vN.sh: one render, its master, its subtitles and its QA, in order.
# Every job file carries the render's own -vN, so a previous version's files can never answer for this one.
set -euo pipefail
JOB=out-dev/.job-<cut>-vN
for f in "$UNMASTERED" "$MASTER" "$SUBS"; do                       # guard first, before any marker is touched
  if [ -e "$f" ]; then echo "REFUSING: $f exists"; exit 3; fi
done
rm -f "$JOB.done" "$JOB.failed"                                    # this version's stale markers, from a re-run
trap 'rc=$?; [ "$rc" = 0 ] || { echo "FAILED: exit $rc"; date > "$JOB.failed"; }' EXIT
echo $$ > "$JOB.pid"                                               # its own PID: see the launch note below

touch "$JOB.stamp"
npx remotion render src/index.ts <Comp> "$UNMASTERED" --concurrency=2 --crf=16
stale=$(find src public -newer "$JOB.stamp" -type f)               # the stamp check is a GATE, not a print
if [ -n "$stale" ]; then printf 'STALE, edited after the bundle started:\n%s\n' "$stale"; exit 4; fi
python3 scripts/master.py "$UNMASTERED" "$MASTER" --spans out-dev/mix-spans.json
node <the subtitle tool> --master "$MASTER" --out "$SUBS"
python3 scripts/check_render.py "$MASTER" --spans out-dev/spans.json --expect-sec <rows totalSec>
date > "$JOB.done"        # written last, and only because every command above exited 0
```

```sh
# launch it detached: its own session and process group, no terminal, every stream redirected
chmod +x render-<cut>-vN.sh
setsid nohup ./render-<cut>-vN.sh > out-dev/.job-<cut>-vN.log 2>&1 < /dev/null &
disown                                        # bash/zsh: drop it from this shell's job table
# Do NOT write $! here. In a shell with no job control (an agent's shell) `setsid` FORKS, so $! is setsid's own
# PID, not the script's, and it is gone a moment later; a poll on it then reads "gone with no marker" while the
# render is still going. Measured both ways. The script writes its own $$ instead, under the same -vN name.

# poll from any later session: done, failed, still running and gone are four different answers
J=out-dev/.job-<cut>-vN
if   [ -f "$J.done" ];   then echo 'done';                        tail -5  "$J.log"
elif [ -f "$J.failed" ]; then echo 'FAILED';                      tail -20 "$J.log"
elif kill -0 "$(cat "$J.pid")" 2>/dev/null; then echo 'still running'; tail -5 "$J.log"
else echo 'gone with no marker: killed (OOM?)';                   tail -20 "$J.log"
fi
```

- **Every stream has to be redirected**, `stdin` included: a job still attached to the session's stdin dies
  or stalls when that session closes, however it was started. `setsid` gives it a new session so the hang-up
  never reaches it; `nohup` is the fallback where `setsid` is missing, and a terminal multiplexer
  (`tmux new -d -s render-<cut> ./render-<cut>-vN.sh`) does the same job and keeps the scrollback.
- **Every job file carries the render's own `-vN`,** not just the cut: stamp, log, PID, done marker and failure
  marker. Named for the cut alone, the *previous* version's files answer for this one — v2 reports "done" the
  second it launches, off v1's marker, and a failed v2 keeps reporting v1's success. The script also clears
  this version's own markers before it starts, so a re-run cannot read its last attempt's result.
- **The done marker means every step passed.** Write it last, after the render, the stamp gate, the master, the
  subtitles and the QA have each exited 0. `set -euo pipefail` plus a `trap` that writes a failure marker does
  that, and records the failing exit code in the log; without it a failed master still leaves a "done". The
  stamp check is a **gate**: a printed file name has to exit non-zero, not scroll past in a log nobody reads.
- **Check it survived before trusting it.** One `ps -p "$(cat out-dev/.job-<cut>-vN.pid)"` a few seconds after
  launch — the PID the **script itself** wrote, not the launcher's `$!` — and the markers at the end. A job that
  died at launch leaves a log of two lines and neither marker.
  An OOM kill leaves no failure marker either — nothing runs after SIGKILL — which is why the poll has a fourth
  branch for "gone with no marker".
- **A refuse-to-overwrite guard at the top**, over every file the script will write, so a re-run cannot eat a
  finished master. Put it *before* the marker cleanup, so an accidental re-run of a finished version refuses
  without destroying that version's "done".
- **One render at a time per machine.** Start them one at a time, or queue them serially in one script that
  stops at the first non-zero exit and looks for a cancel between renders
  (`[ -f out-dev/.stop-queue ] && exit 0`), so the queue can be stopped cleanly (§2). Never start the second
  while the first is running, and never a render beside a Blender bake or another agent's build.
- **After an out-of-memory kill, lower the concurrency and start again.** The kill leaves no error in the log:
  the frame counter just stops, the exit code is non-zero or the process is simply gone. One 15,180-frame
  render died at frame 9,587 at `--concurrency=4` and finished at `--concurrency=2` on the same machine. Set
  concurrency from free memory, not from the core count.
- **Write the log and the QA output next to the render,** named for the cut and version, and cite them in the
  hand-off. A render whose log is gone cannot be argued about.
- **Give every downstream tool an absolute output path.** A subtitle or QA tool that joins its own project
  root to the path you pass writes into a stray folder tree instead of the delivery folder, silently and in
  every language. Check where each file actually landed before the review, and look for stray directories
  that appeared inside the worktree.

## 6. Delivery

- Open the master for the owner with `open <path>`. Never auto-play audio auditions.
- Ship subtitles with each master (tuff-marketing-languages makes them, along with a burned-in captioned cut
  for muted social autoplay).
- The hand-off message follows the tuff-marketing shape. Add the runtime, the loudness readings and the gate
  results.
