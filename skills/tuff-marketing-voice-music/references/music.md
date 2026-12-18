# Music: prompts, measuring, cutting to length, licence

Part of `tuff-marketing-voice-music`. The scripts are `lyria-option.mjs`, `beat-grid.py` and `bar-cut.py`.

## 1. The Lyria request (what `lyria-option.mjs` sends)

```http
POST https://generativelanguage.googleapis.com/v1beta/interactions
x-goog-api-key: <key>
Content-Type: application/json
Api-Revision: 2026-05-20
```

```json
{"model": "lyria-3-pro-preview", "input": [{"type": "text", "text": "<prompt>"}],
 "response_format": {"type": "audio", "mime_type": "audio/wav"}}
```

- **The response:** one `audio` item, a 48 kHz stereo 16-bit WAV, plus a `text` item with section markers (`[[A0]]`, `[[B1]]` …).
  - The markers come back **without times**, so they cannot place a cut. Keep them in the provenance JSON.
  - Find the sections in the measured bar table instead (§3).
- **Expect variation.**
  - Results vary per call, and multi-turn editing is not supported.
  - A track costs about $0.08, so generate 5–10 variants of a prompt and pick by ear.
- **Choose the model.**
  - The pro model returns up to about 3 minutes.
  - A "clip" model always returns about 30 s and starts at full energy, which is the wrong shape for an underscore.
  - Model ids change, so check the current list.
- **Length requests are not reliable.** Sometimes they are ignored (asking for 30 s returned 61 s, and 45 s returned 63 s), and sometimes roughly honoured (90 s returned 87 s). Measure the result, generate long, then cut on bar lines.
- **The output is loud:** about −12 LUFS, with true peaks above 0 dBFS.
  - Never normalise it on its own.
  - Measure it, and fold its level into the bed's base gain (`loudness.py measure --bed-base`, `mix-and-master.md` §2).
- **A job can take minutes.** The script waits up to 15 minutes and does not retry, because a music job costs money.

## 2. Prompt anatomy (five parts, in this order)

1. **"Instrumental only, no vocals, no lyrics."** There is no flag for it.
2. **The role:** an underscore for what kind of film, under what voice.
3. **Mood words,** including that it sits under speech.
4. **An explicit NOT list,** written from the owner's rejections in §7.
5. **Instruments, with a BPM and a key, then timed sections** ending on a held chord.

Example for a fictional brand (Brewline, a café point-of-sale app):

```text
Instrumental only, no vocals, no lyrics.
An underscore for a short product film about a café point-of-sale app, narrated by a warm, unhurried voice.
Calm, modern, friendly, quietly confident; it sits under speech and never competes with it.
Not: no heavy bass, no 808s, no drops, no hip-hop beat, no pop hook, no orchestra, no bells, no sentimental piano, no whimsy.
Muted electric-guitar plucks, soft electric-piano chords, light brushed percussion, a barely-there kick. 98 BPM, D major.
[0:00-0:20] Electric-piano chords alone, lots of air.
[0:20-0:40] Guitar plucks and brushes enter, still sparse.
[0:40-0:50] One soft lift: the kick arrives and the chords open up.
[0:50-2:30] Steady and even, small variations only, no second lift.
[2:30-2:50] Thin back to the electric piano; end on one held chord that rings out.
```

- **Never name an artist, a song, a film or a brand.** Such prompts get refused as recitation ("no audio returned"). Describe the sound instead.
- **A music round changes one part of the prompt per option.** For example: "A: as is. B: brushes replaced by a soft shaker. C: the same at 88 BPM."

## 3. Measure every result

`python3 scripts/beat-grid.py option-B.wav --json grid-B.json`

- **The output:**
  - `bpm` and `beatSec`;
  - `firstDownbeatSec`, the first bar line;
  - a table of bars with their start time, dB and low-band dB.
- **Reading the bar table:**
  - **The intro:** quiet bars.
  - **The lifts:** jumps of 3 dB or more, often with the low band rising. A track can have several. The one that lands on the logo is the **biggest jump before the logo**, not the first jump.
  - **A drop:** one or two quieter bars in the middle.
  - **The ending:** the dB falls.
  - **The held chord:** where the low band falls but the level holds.
  - **Phrases:** they usually run 4 or 8 bars, counted from the intro's first bar or from a lift. Keep seams on those boundaries where you can.
- **If the BPM is half or double what you tap,** narrow `--min-bpm` and `--max-bpm` around what you hear, and run it again.
- **The script assumes 4/4.** For 3/4 or 6/8, treat its bars as approximate and check every cut by ear.
- **The prompt's BPM is a request, not a fact.** Asked for 105, a track measured 102. Cutting on the asked tempo drifts off the picture within a minute.

## 4. Cut to length on bar lines

`bar-cut.py` keeps whole bars, counted from the first downbeat (bar 0).
- `a-b` keeps bars a to b−1.
- `start` keeps any pickup before bar 0.
- `end` keeps the natural ring of the last chord.

Every seam is an equal-power crossfade (30 ms by default) that ends on the bar line. That way the downbeat after the seam is the incoming bar's own attack, and the grid stays continuous.

### Shorter (teaser or cutdown)

Plan from the bar table. Suppose a track at 96 BPM (2.5 s bars) with its first downbeat at 0.30 s. Its biggest lift is at bar 16 (a smaller one is at bar 8), and the held chord is at bar 40. The teaser lasts 30 s, the logo draws at about 20 s, and the end card runs from 25 to 30 s.

**No picture yet?**
- Assume the logo lands at the cut's end minus the ending's length (the held chord and its ring), and cut to that.
- Mark it as an assumption in `owner-questions.md` and in the hand-off, so the cut is checked against the picture later.

```bash
python3 scripts/bar-cut.py option-B.wav grid-B.json teaser-B-30s.wav \
  --keep start-8,16-17,39-end --length 30 --fade-out 2
```

- **Intro:** the pickup plus bars 0–7, an 8-bar phrase. The biggest lift (bar 16) then lands at 0.30 + 8 × 2.5 = 20.3 s, on the logo.
- **Lift:** one bar of it, then a jump to bar 39. The held chord (bar 40) lands at 25.3 s, under the end card.
- **The chord rings** to 30 s, fading over the last 2 s. An end card is never silent.
- **Whole bars move the lift in 2.5 s steps.** Absorb the remainder in one of two ways:
  - with the bed's start offset in the film's timeline;
  - or by moving the visual hit to the downbeat (`tuff-marketing-film`).

### Longer

Repeat whole 4- or 8-bar phrases from the steady section, where the bar table is flat:

```bash
python3 scripts/bar-cut.py option-B.wav grid-B.json bed-B-240s.wav --keep start-24,8-24,24-end
```

- To lengthen the intro, repeat bars that are pads alone. Never repeat the very first bar, because it fades in.
- Never time-stretch music to fit, and never regenerate just to change the length.

### Verify every cut

- `bar-cut.py` prints each seam's grid error (it must be under 1 ms) and a click flag. It exits non-zero if either fails.
- Run `beat-grid.py` on the result. The tempo should be unchanged and the downbeat phase continuous.
- Listen through every seam once.

## 5. Hand the grid to the film

Write the beat grid JSON for `tuff-marketing-film`, which uses it like this:
- The narration never moves.
- A visual event moves to the nearest beat if one is within 0.25 s.
- A big moment (the logo, the lift, a reveal) takes a downbeat if one is within 0.25 s.
- An event that cannot reach a beat stays where it is.

## 6. Licence and provenance

- **The licence.**
  - Lyria output carries no stated commercial licence or indemnity at the time of writing, and it is watermarked (SynthID).
  - Label every option TEMP in its JSON (the script does this), and flag it to the owner before any public release.
  - The owner chooses between AI music and a licensed track. Record a licensed track's source URL and licence before it is used.
- **Provenance:** keep each option's prompt, model, section markers, response id and date beside its WAV. A rejected option moves to `alt/`; nothing is deleted.
