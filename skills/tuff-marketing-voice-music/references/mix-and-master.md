# Mix and master: recipes, the master method, measured cases

Part of `tuff-marketing-voice-music`. Starting levels are in SKILL.md. This file covers building the mix with ffmpeg alone, and how to check it. If the film renderer (`tuff-marketing-film`) or an editor does the mix, use the same numbers as volume keyframes, and master with the same method.

**One rule over all of it: no dynamic normalisation anywhere.**
- Every level change is one linear gain.
- The only non-linear steps are:
  - the true-peak cap on each take (§4);
  - the master's true-peak limiter (§7).
- In testing, loudnorm's dynamic mode flattened a bed's intro-to-lift jump from 13.0 dB to 8.0 dB, and collapsed a master's voice lead from 11.7 LU to 3.0 LU.

## 1. Ducking from the narration's timing

- **What a span is:** slot start plus voice offset, to that plus the take's duration.
- **Give the spans inline or as a file** (one `start end` or `start-end` per line, `#` for comments):

```bash
python3 scripts/duck.py --spans 2.0-13.51,15.5-26.58                # -7 dB, 0.5 s down, 0.7 s up
python3 scripts/duck.py --spans-file spans.txt --depth -10          # a second voice
```

- **The expression it prints** holds the bed at full level outside speech, and at the depth under it.
  - Use it as `volume='<expression>':eval=frame`.
  - Keep the single quotes: they protect its commas inside the filter graph.
- **As tested:**
  - it measured exactly −7.0 dB under each span and 0.0 dB elsewhere;
  - 30 spans make an 1800-character expression, which ffmpeg accepts.

## 2. The bed's level: measured and folded in, never normalised

```bash
python3 scripts/loudness.py measure bed-B.wav --bed-base -12 --narration -19.5
# bed-B.wav: I -16.9 LUFS  TP 0.1 dBTP  LRA 8.4 LU  ->  bed gain for the mix: volume=-14.60dB
```

- `--narration` is the takes' actual level, after `loudness.py gain`.
- `--bed-base` is how far under the narration level the bed sits: about −10 to −13 dB, judged per track.
- The printed gain is one linear number. Use it as the bed's `volume` in the mix. The bed's arc stays exactly as composed (13.0 dB intro-to-lift, as tested).

## 3. Voice options, music options, reels

- **Voice options:**
  - `python3 scripts/loudness.py gain --out-dir r1/matched r1/A.wav r1/B.wav r1/C.wav`.
  - It picks one common target: the lowest of −16 and each clip's I + (ceiling − TP).
  - It prints that target and applies one gain to each clip.
  - As tested, three TTS takes landed at −19.5 LUFS, matched within 0.1 LU, with no peak over −1.5 dBTP.
- **A music option under the voice** (an audition clip). Use the same take, ducks and base for every option:

```bash
EXPR="$(python3 scripts/duck.py --spans 2.0-13.51)"
ffmpeg -n -i option-B.wav -i take-A.wav -filter_complex \
 "[0:a]atrim=0:30,volume=-14.60dB,volume='$EXPR':eval=frame,aformat=channel_layouts=stereo[bed];\
  [1:a]adelay=2000|2000,aformat=channel_layouts=stereo[vo];\
  [bed][vo]amix=inputs=2:duration=first:normalize=0[m]" \
 -map "[m]" -c:a pcm_s16le teaser-r2-B-with-voice.wav
```

  - **`normalize=0` is required.** On its defaults, amix scales every input by 1/n, silently dropping the voice.
  - **Force stereo on every input.** With a mono take as amix's first input, the output came out mono and folded the stereo bed down. Putting the bed first also avoids it.
  - A mono take in a stereo mix keeps its loudness, but loses 3 dB of per-channel peak.
- **The round's reel:**
  1. join the options (`reel.sh`);
  2. apply one gain to the whole reel: `loudness.py gain --out-dir rounds <raw reel>`.

  Gain mode is always a single linear gain. Never normalise each option after mixing: its voice level would move, and the option with the louder voice would sound better.

## 4. The full film

```bash
# spans.txt: one line per take, "start end" on the film's timeline. Stems first, then the mix.
CAP="aresample=192000,alimiter=limit=0.56234:attack=5:release=50:level=disabled:latency=1,aresample=48000"  # -5 dBTP
ffmpeg -n -i bed-B-240s.wav -i line-01.wav -i line-02.wav -i line-03.wav -filter_complex \
 "[0:a]volume=-14.60dB,volume='$(python3 scripts/duck.py --spans-file spans.txt)':eval=frame,aformat=channel_layouts=stereo[bed];\
  [1:a]$CAP,adelay=2000|2000,aformat=channel_layouts=stereo[v1];\
  [2:a]$CAP,adelay=15500|15500,aformat=channel_layouts=stereo[v2];\
  [3:a]$CAP,adelay=28500|28500,aformat=channel_layouts=stereo[v3];\
  [bed][v1][v2][v3]amix=inputs=4:duration=first:normalize=0[m]" \
 -map "[m]" -c:a pcm_s16le film-mix-v1.wav
```

- **One `adelay` per take,** in milliseconds, equal to the take's start on the timeline. Set `amix inputs=` to the number of takes plus one for the bed.
- **The take cap:**
  - **The limit:** each take's true peak is capped at about its loudness + 14.5 dB. Above, takes at −19.5 LUFS are capped at −5 dBTP (0.56234 linear).
  - **Why:** TTS takes measured a 16–18 dB crest (peak minus loudness). Uncapped, those peaks are what the master's limiter has to catch.
  - **As tested:** the cap took a −14 master's limiting from 3.2 dB to 1.0 dB, and moved the voice region by only 0.2 LU.
- **The voice's lead, measured:**
  1. Render two stems with the same graph: the voice alone (the takes into `amix`, then `apad=whole_dur=<film length>`) and the ducked bed alone.
  2. Run `loudness.py measure stem-voice.wav stem-bed-ducked.wav --spans-file spans.txt`.
  3. The lead over the ducked bed is the voice stem's "in narration spans" loudness minus the bed stem's. The mix's own measure gives the lead over the music-only stretches.
- **No fixed range for the lead is given here.** Judge it by ear, and record the approved value in §7, so the next cut starts from it.

## 5. Sound effects

- **Sparse:** whooshes on major transitions only, a muted click on a tap, one swell for the single biggest moment.
- **Never two within about 1 s.**
- **At least 20 dB under the narrator.** Measure it on the stems with spans, not by eye.
- **Keep them on their own stem.**
- **Use sounds you own or have licensed,** and record their source. Never use a platform's own chimes or sonic logo.

## 6. Stems and language versions

- Keep the narration, the bed (cut to this film's length) and the sound effects as separate stems.
- A language version (`tuff-marketing-languages`) swaps the narration stem. Its timing differs, so:
  - rebuild `spans.txt`, the duck and the stems from that language's spans;
  - cut a bed of that language's length under its own name.

  It never overwrites the source-language bed or mix.

## 7. Master: the method (`loudness.py master`)

```bash
python3 scripts/loudness.py master film-v3.mp4 film-v3-master.mp4 --spans-file spans.txt   # -14 LUFS, -1.5 dBTP
```

1. Measure I and TP (ebur128, true peak).
2. gain = target − I.
3. **Take the encoder's headroom off the ceiling.** A lossy output encodes above the limited waveform, so the
   working ceiling is `ceiling − --encode-headroom` (0.5 dB by default for AAC, 0 for `.wav`). The delivered
   file is what has to meet the ceiling, not the waveform before the encode.
4. If TP + gain ≤ the working ceiling: apply `volume=<gain>dB`, and nothing else.
5. Otherwise: apply the gain, then a true-peak limiter, `aresample=192000,alimiter=limit=<working ceiling − 0.3 dB, linear>:attack=5:release=50:level=disabled:latency=1,aresample=48000`.
   - `latency=1` compensates the limiter's look-ahead.
   - Without it, the audio lands about 5 ms late (measured on a click track).
   - Use the same setting wherever the limiter runs, including the take cap in §4.
6. Re-measure the encoded file. It FAILS (exit 1) if TP > ceiling, or if I is more than 0.5 LU off target.
7. Report how much the limiter took off the peaks. Above 6 dB, WARN "rebalance the mix". An approved film needed 3.8 dB with every check passing.
8. Never use loudnorm or any dynamic normalisation.
9. With spans: report the voice's lead over the music-only stretches, before and after. It FAILS if the lead moves more than 1 LU.

- **Outputs:**
  - The video stream is copied. `.m4a`, `.mp4`, `.mov`, `.mkv` and `.m4v` get AAC 256k at 48 kHz; `.wav` gets 16-bit PCM.
  - A failed render leaves no file.
  - A master that fails its checks is kept as `<name>.FAILED.<ext>`. Move it to `alt/`; nothing is deleted.
  - A new master is a new version (`-v2`, `-v3`).
- **AAC raises the true peak, by more than the limiter's own 0.3 dB margin.** Measured with ffmpeg 7.1 on
  WAVs limited to −1.8 dBTP and re-encoded at 48 kHz: **+0.0 to +0.2 dB at 256k** on bed-and-transient
  material, +0.2 to +0.8 dB at 128k, and up to **+1.1 dB at 256k** on square-edged transients. One
  limited bed measured −1.6 dBTP as WAV, −1.4 at 256k and −1.3 at 128k. So a master aimed at exactly −1.5
  is delivered **over** the ceiling — the same mechanism behind masters delivered at −1.2 and −1.3 dBTP by a
  pipeline that set the ceiling on the **pre-encode** waveform (`loudnorm=…:TP=-1.5` and then `-c:a aac`).
  Whatever sets the ceiling has to account for the encode after it. Hence the headroom in step 3.
- **The headroom buys a first-try pass. Step 6 is the gate.** With the default 0.5 dB, a synthetic cut whose
  gain-only peak would have been −1.60 dBTP (just inside the old ceiling, so the old code shipped it
  unlimited) goes through the limiter instead and delivers −2.3 dBTP. A deliberately hostile signal —
  square-edged 3 kHz transients — still over-shoots: it delivered −0.2 dBTP with no headroom, −1.4 with the
  default 0.5, and needed 1.4 dB before it cleared the ceiling. **The overshoot is not linear in the
  headroom** (1.0 dB delivered −0.3, worse than 0.7 dB did), so when the FAIL line names a headroom to try,
  treat it as a lower bound and expect to raise it again. Nothing over the ceiling is ever delivered quietly:
  the re-measure keeps it as `.FAILED.<ext>`.
- **If something re-encodes the file after mastering, the master is not the delivered file.** A subtitle
  burn-in, a platform transcode or a second `-c:a aac` pass raises the peak again. Master last, copy the
  audio stream (`-c:a copy`) in anything downstream, and measure the file you actually ship.
- **Other targets:** web and social use −14 LUFS. Broadcast uses −23 (EBU R128) or −24 (ATSC) with its own true-peak rule, so ask before mastering for broadcast.

### Measured cases (75 s test cut; the same bed, voice and take level throughout)

| Mix | Master result |
|---|---|
| Narration on 63% of the runtime, take peaks not capped | −14.3 LUFS, limiter 3.2 dB, lead 11.4 → 11.2 LU: PASS |
| The same, take peaks capped (§4) | −14.1 LUFS, limiter 1.0 dB, lead 11.2 → 11.1 LU: PASS |
| Narration on 15% of the runtime, target −14 | Limiter 6.8 dB (WARN), −15.9 LUFS, lead −2.7 LU: FAIL |
| The same, target −16 | Limiter 4.8 dB, −17.1 LUFS, lead −1.6 LU: FAIL |
| The same, target −18 | Limiter 2.8 dB, −18.5 LUFS, lead −0.7 LU: PASS |
| For contrast: the old dynamic loudnorm master of the 15% cut | lead 11.7 → 3.0 LU |

**What "rebalance" means:**
1. **The voice's peaks are usually the loudest element.** Cap the take peaks (§4) and remix.
2. **In a cut that is mostly music, the music sets the integrated loudness.** Reaching −14 then lifts the voice far above where it sits in a narration-led film. Raising the bed or deepening the duck did not fix it in testing.
   - Ask the owner for that cut's target.
   - Record it in §7.
   - Until they answer, log the assumption in `owner-questions.md`.

**Then check:**
- `PASS` was printed;
- the duration matches the input;
- one full listen-through with the picture, by a person. If you cannot listen, put it in the hand-off with who does it (hub hand-off item 5).

## 8. Checking sync

Check A/V sync from the waveform, never from a model watching the video: one placed a word seconds off its true time.
1. Extract the master's audio.
2. Compute 20 ms RMS envelopes of it and of the narration stem.
3. Cross-correlate them. The peak lag should be 0, within one video frame.

To check a word against a visual, measure the word's onset (`tts-takes.md` §7) and compare it with the frame number.
