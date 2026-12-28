---
name: tuff-marketing-voice-music
description: Use when casting or recasting a narrator voice, generating, checking or regenerating text-to-speech narration takes (Gemini TTS or another engine), running voice or music auditions with an owner, writing a TTS style prompt or an AI music prompt (Lyria or similar), cutting a music bed shorter or longer to fit a film, setting music, voice and sound-effect levels or ducking, or loudness-mastering the soundtrack of a promo, explainer or sales film, in any language. Also use when a take passes its transcript check but sounds wrong, when one audition option keeps winning for no clear reason, or when generated music drifts off the picture's cuts.
---

# Tuff Marketing: voice and music

## Overview

The sound stage of the Tuff Marketing family: narrator casting, narration takes, music, mix and master.
**REQUIRED BACKGROUND:** `tuff-marketing`. It covers the brand pack and the shared rules, including how finished audio reaches the owner.

**If `references/` and `scripts/` are not beside this file,** your platform copied `SKILL.md` on its own. They are in the
Tuff Marketing repo checkout (`Tuff-House/Tuff-Marketing`), under `skills/tuff-marketing-voice-music/`; clone or pull it, and
run the scripts from there.

**Core principle:** the owner casts by ear, in context, in small fair rounds. Everything else is measured. Every option is heard under the real narration, at matched loudness, next to the current pick. Fit, transcript, tempo, seams and loudness are numbers you check before anyone listens. The ear has the last word, and outside the source language that means a native ear.

- **Inputs:**
  - the owner-approved script with a time slot per line (`tuff-marketing-script`);
  - brand pack §5 (tone) and §7 (current casting).
- **Outputs:**
  - an approved take per line;
  - the music bed cut to the film, with its beat grid;
  - mix levels and the mastered soundtrack, for `tuff-marketing-film`;
  - §7 updated.

## When to use

- A new film or cut needs a narrator, takes or a music bed.
- The owner asks for a different voice, read, track or level.
- A language version needs narration. The words come from `tuff-marketing-languages`; the voice comes from here, after the source-language cut is approved.
- A teaser or cutdown needs a shorter bed, or a longer cut needs a longer one.
- A take sounds wrong though its transcript passes, or the mix feels loud, quiet or muddy.

**Not for:**
- writing narration lines (`tuff-marketing-script`);
- timing picture to the beat, or rendering (`tuff-marketing-film`);
- subtitles (`tuff-marketing-languages`).

## Quick reference

| Step | Do | Done when |
|---|---|---|
| Read brand pack §7 | The current picks become option A | you know A |
| Voice round | A, B, C read one real line (~12 s), gain-matched to one common target, in one reel | the owner picks or combines |
| Music round | 3 beds (~30 s) under the chosen voice: each bed at its measured gain, same ducks, same take, then one gain for the reel | the owner picks or combines |
| Takes | One request per line, with the style in the style field | fit, read-aloud guards, WER ≤ 0.1, ear check; outside the source language, a native listen |
| Music option | 5-part prompt, a new name per option | beat grid measured |
| Length | Cut or repeat whole bars; the crossfade ends on the bar line | seams < 1 ms off the grid, no click |
| Mix | Bed at its folded base gain; duck −7 dB under the narrator; take peaks capped | the voice's lead measured and approved by ear |
| Master | `loudness.py master`: one gain, a true-peak limiter only if needed; never loudnorm | PASS: TP ≤ ceiling, I within 0.5 LU, lead moved ≤ 1 LU |
| Record | Picks, rejections and the owner's reasons go in §7 | §7 filled in |
| Hand off | Listens you can't do, each with who does it (hub hand-off item 5) | none reported as passed |

## Scripts

The scripts are in this skill's `scripts/` folder. Run each through its interpreter; usage and next-step hints print their absolute paths. They need Node 18+, Python 3.8+ and ffmpeg.

| Run | It does |
|---|---|
| `node scripts/tts-take.mjs` | One Gemini TTS take plus a provenance JSON. No default voice; refuses to overwrite. |
| `node scripts/check-take.mjs` | Fit, read-aloud guards, transcript and WER (`--lang` en/ru/ar/uz normalisation, scoring only: `scripts/text-fold.mjs`); writes `<take>.wav.check.json`. Exit 0 pass, 1 a check failed, 2 usage or unreadable input, 3 API or network failure (the take is unchecked, never a pass). |
| `node scripts/lyria-option.mjs` | One Lyria music option plus provenance. One attempt; refuses to overwrite. |
| `python3 scripts/beat-grid.py` | Measured BPM, first downbeat, and dB per bar (intro, lifts, ending). |
| `python3 scripts/bar-cut.py` | A shorter or longer bed cut on bar lines, with every seam verified. |
| `python3 scripts/duck.py` | The ffmpeg ducking expression from narration spans, depth, attack and release. |
| `python3 scripts/loudness.py` | `measure` (with spans: the voice's lead; with `--bed-base`: a bed's mix gain), `gain` (voice options, reels), `master`. Never dynamic. |
| `bash scripts/reel.sh` | Joins options with 1.2 s gaps; prints each start time once the reel is written. |

- **Retries:** the TTS and transcript scripts try each request up to 4 times (429, 5xx, network); `--max-attempts N` caps that for a strict budget.
- **The key:** `GEMINI_API_KEY_FILE` naming a file that holds it (preferred: an inline `GEMINI_API_KEY=…` on a command line can show in shell history and process listings), else `GEMINI_API_KEY`. It is sent only as the `x-goog-api-key` header, never in a URL, a log, a provenance file or the repo; error text prints it as `***`.
- **Another engine?** Keep the method and every check; only the request changes. See `references/tts-takes.md`.
- **The comparison normalisation is scoring only.** `--lang` folds spelling conventions in the two copies WER
  compares (Arabic tashkeel and letter variants; Uzbek's 2026 Latin alphabet, legacy Latin, Cyrillic and
  whole numbers written in digits). The take's text, the stored transcript, the screen text and the subtitles
  are never rewritten. Adding a language means a branch in `scripts/text-fold.mjs` and cases in
  `scripts/check-take.test.mjs`.
  **A fold must never make two different amounts equal** — give every number rule a negative case. A decimal or
  a grouped number is left as digits for that reason; only a standalone integer becomes words, and the match
  reads the whole numeric form — sign and separators included — so ".05", ".5" and "5" stay three amounts.
- **Tests:** `node --test scripts/check-take.test.mjs` runs offline, with no API key (18 cases). Run it after
  any change to the normalisation, and check that the en/ru/ar cases still pass.

## Casting rounds

1. **Voice before music.** Music is judged only under the chosen voice.
2. **Three options: A, B and C.** A is the current pick from §7.
   - B and C each differ from A along **one named dimension**, with everything else held: the same line, and the same style file unless the dimension lives in the style.
     - Voice: timbre (another voice of the same gender and accent), age, warmth or pace.
     - Music: instrument, density, tempo or mood.
   - Pick voices from the provider's catalogue. For Gemini: 30 prebuilt voices, each with a one-word character, plus a Voice Library you can filter by gender, pitch, accent and persona (`references/tts-takes.md` §1).
   - Say which, e.g. "A: as is. B: same persona, an older, lower voice. C: A's voice, warmer style."
3. **The first round, with nothing in §7.** Write one persona from brand pack §2 and §5, e.g. "a café owner who has run a busy counter for fifteen years: warm, unhurried, sure". A, B and C are three catalogue voices reading it; A is the closest fit, and you say it is a guess.
4. **No script yet?** Write the casting line from brand pack §3 (built claims only) and §1 (one locked line, used whole), about 12 s ± 2 s. Log it in `owner-questions.md` as written on assumptions (hub). A casting line has no slot, so skip the fit check.
5. **Length.** A voice option is one real line of about 12 s. A music option is about 30 s under the voice, long enough to reach its lift.
6. **Match loudness, or the louder option wins.**
   - **Voice:** `python3 scripts/loudness.py gain --out-dir <dir> A.wav B.wav C.wav` picks one common target low enough that no clip passes the ceiling (TTS takes often land near −19.5 LUFS, not −16) and applies one gain each. Matched means within ±0.5 LU.
   - **Music:** never normalise a bed on its own. Measure it (`loudness.py measure bed.wav --bed-base -12 --narration <take level>`) and use the printed gain, so its arc is untouched. Mix every bed with the same ducks under the same take, join, then one gain for the whole reel (`loudness.py gain`).
7. **One reel per round,** 1.2 s between options (`reel.sh`), the order and start times in your message.
   - Before a film exists: `<brand>-cast-r<N>-voices-ABC.wav`. Once it exists: `<cut>-r<N>-voices-ABC.wav` or `<cut>-r<N>-music-ABC-with-voice.wav`.
   - N goes up every round; a name is never reused. An assumption mark goes in `owner-questions.md` and the hand-off, never in the filename.
8. **Hand the reel over** under the `tuff-marketing` shared rules; the rule on audio applies here.
9. **Combinations,** e.g. "B's tone with C's accent": keep the winning voice, move the liked quality into its style prompt, and make two or three takes of that one combination.
10. **A fresh round** only when all three are rejected. Change one dimension at a time, and say which.
11. **Record as soon as the owner speaks:** the pick, the rejections and the reasons go in brand pack §7.

**Never run a big blind test** (eight voices, answer-key files). Nobody can judge eight in a row by ear; order and loudness decide it, not the voice.

## Narration takes

- **One request per script line.** The text is the line exactly, with numbers spelled the way they should be spoken.
- **Direction goes in the engine's style field, never in the spoken text.** Pasted into the text, it gets read aloud.
- **Style prompt anatomy.** One file per read, copied between runs, never paraphrased.
  1. **Persona:** "a café owner who has run a busy counter for fifteen years". Outside the source language, add "a native <language> speaker".
  2. **Delivery:** for example warm, low and assured.
  3. **Pace,** in one sentence: "brisk, a little quicker than a documentary read".
  4. **Register:** "persuasive through quiet conviction, never hyped".
  5. **Pronunciation lines** for every brand name and acronym: "Brewline is said BROO-line, like brew plus line."
- **Pace lives in the style prompt.** Never speed audio up to fit (no atempo, playback rate, resampling or squeezed silences): re-time the slot or reword. A faster style is a new read: an option, never a swap.
- **Style read aloud despite the annotation:** shorten the style, then try another voice. `check-take.mjs` flags more than 10% inserted words as well as the length guard, because a short phrase read aloud slips under the length guard.
- **Takes are never overwritten.** A take is three files, `X.wav`, `X.wav.json` and `X.wav.check.json`. A rejected take moves, all three together and renamed together, to the `alt/` inside its round's or line's folder (`references/tts-takes.md` §4). Nothing is deleted.
- **Locked takes.** Once the owner approves a take, reuse it unchanged in every cut that has those exact words. A new take of a locked line is an option, never a silent swap.
- **Concurrency:** at most 4 requests at once.

### QA gate, in order (`check-take.mjs`)

1. **Fit:** clip length ≤ slot − voice start offset − 0.2 s. (A casting line has no slot: skip it.)
2. **Read-aloud guards:** longer than 1.6 × words ÷ words-per-second + 1 s (2.5 words/s for English; for another language, the median of its approved clips), or more than 10% inserted words. Regenerate.
3. **Transcript:** WER ≤ 0.1 after normalisation. Digits are flagged for a listen, not scored. Exit 3 means no transcript: the take is unchecked.
4. **Ear check:** the brand name, acronyms, word endings and stress, and calm lines that are actually calm.
5. **A native listen, outside the source language.** WER is weak evidence there: the transcriber drops diacritics, respells names and writes digits.

**Fix order:** redraw (up to three takes), then reword, then re-time the slot. Never speed the voice up.

**Listens you can't do.** If you cannot listen, or cannot judge the language, steps 4 and 5 belong to a person. List each one in the hand-off with who does it (`tuff-marketing` hand-off item 5), and never report it as passed.

**Respell for the engine; keep the screen text correct.** When the engine misreads a word, first add a pronunciation line to the style; if that fails, respell or reorder the spoken text only. On-screen text and subtitles keep the correct spelling. Examples by language: `references/language-traps.md`.

## Music

- **Prompt anatomy, with an example:** `references/music.md`. Say "instrumental only" in the prompt text; there is no flag for it.
- **Describe sounds; never name an artist, a song or a brand.** Such prompts get refused ("no audio returned").
- **Measure, don't trust.** Run `beat-grid.py` on every result. BPM and length in the prompt are requests: asked 105 BPM, a track measured 102; length requests are sometimes ignored and sometimes roughly honoured. Section markers come back without times.
- **Give every option a new name** (`lyria-option.mjs` refuses to overwrite), with its provenance JSON beside it.
- **Length:** cut with `bar-cut.py`, never time-stretch. Keep seams on 4- or 8-bar phrase boundaries where you can.
  - **Shorter:** intro up to a downbeat; jump on a bar line to the bar before the final held chord; land the **biggest** lift before the logo on the logo (not the first 3 dB jump); let the chord ring under the end card and fade over the last 1.5 to 3 s. With no picture yet, assume the logo lands at the end minus the ending's length, and mark that as an assumption.
  - **Longer:** repeat whole 4- or 8-bar phrases of the steady section.
- **Licence.** AI music may come with no commercial licence or indemnity (Lyria states none at the time of writing, and watermarks its output). Flag it to the owner before any public release; a licensed track is the alternative.

## Mix and master

| Element | Starting point (calibrate by ear, then record it in §7) |
|---|---|
| Narration | All takes gain-matched to one level: −16 LUFS, or the lower common target the ceiling allows |
| Take peaks | Cap each take's true peak at about its loudness + 14.5 dB before placement: TTS takes measured a 16–18 dB crest |
| Music bed | Never normalised on its own: one linear gain = narration level − bed loudness + a base of about −10 to −13 dB, per track (`loudness.py measure --bed-base`) |
| Under the narrator | Duck −7 dB: down over the 0.5 s before the voice, back up over 0.7 s after it (`duck.py`) |
| Under a second voice (an in-film character or a demo voice) | Duck −10 dB |
| Sound effects | Sparse: big transitions only, never two within about 1 s, at least 20 dB under the narrator |
| Master (web) | `loudness.py master` to −14 LUFS, −1.5 dBTP: one gain, then a true-peak limiter only if that gain would pass the **working ceiling** — the ceiling less `--encode-headroom` (0.5 dB for AAC, 0 for `.wav`), because the lossy encode raises the peak. Never loudnorm or any dynamic normalisation on a mix. |

- **The voice's lead:** measure it (`loudness.py measure` with the narration spans, on the stems) and judge it by ear; record the approved value in §7. No fixed range is given here.
- **Read the FAIL before reacting to it — the two have different fixes.** A delivered true peak over the ceiling is an **encode overshoot**: the mix is fine, so raise `--encode-headroom` (the FAIL line names a lower bound to try; the overshoot is not linear in the headroom, so raise it again if it repeats) and master again as a new version. A WARN that the limiter took more than 6 dB off the peaks is **excessive limiting**: rebalance, not a harder limit — cap the take peaks, or, in a cut that is mostly music, ask the owner for a lower target. Measured cases and the recipes: `references/mix-and-master.md`.
- Music events and visual hits land on the beat grid's downbeats. The narration never moves to meet the music (`tuff-marketing-film`).
- Broadcast and cinema use other targets (EBU R128 is −23 LUFS, ATSC is −24). Ask before mastering for them.

## Common mistakes

| Mistake | Fix |
|---|---|
| A big blind test of many voices | Three labelled options, with the current pick as A |
| Options at different loudness | `loudness.py gain` to one common target; for music, the beds' measured gains, then one gain for the reel |
| Normalising a bed, or loudnorm on a mix | One linear gain folded into the base; the master's only non-linear step is its true-peak limiter |
| Music auditioned on its own, or under different takes | Under the chosen voice, with the same take and the same ducks |
| B and C both change several things | One named dimension each, the rest held, so the owner's pick tells you something |
| The owner's verdict kept only in chat | Write it in §7 straight away, with the reasons |
| Style direction pasted into the spoken text | Put it in the style field only |
| Relying on a tool's default voice | No defaults: name the cast voice on every run |
| A rejected take moved without its `.json` files | Move and rename all three together into the folder's `alt/` |
| A long take sped up, or a faster style swapped in | Re-time the slot or reword. A faster read is an option. |
| A WER pass taken to mean "it sounds right" | An ear check, plus a native listen outside the source language |
| A listen you couldn't do reported as passed | List it in the hand-off with who does it |
| On-screen text changed to match a respelling | Respell in the spoken text only |
| Trusting the prompt's BPM or length | Measure the beat grid, then cut to length |
| Cutting music mid-bar, or time-stretching it | Whole bars, with the crossfade ending on the bar line |
| amix left on its defaults, or a mono take as its first input | Set `normalize=0`, and force stereo on every input (or put the bed first) |
| An artist's or brand's name in a music prompt | Describe the sound instead |
| AI music shipped publicly without asking | Flag the licence to the owner first |
