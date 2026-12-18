# Narration takes: requests, checks, onsets

Part of `tuff-marketing-voice-music`. This reference holds the voice catalogue, the request mechanics for Gemini TTS, how to port them to another engine, the transcript check, checks beyond WER, and how to measure word onsets without an aligner.

Model ids and API details age. The scripts take `--model`, so check the provider's current model list before a new production.

## 1. The voice catalogue, and picking B and C

- **The official list:** <https://aistudio.google.com/docs/speech-generation#voices>, the "Voice options" section of the Gemini speech-generation docs. The older `ai.google.dev/gemini-api/docs/speech-generation` URL redirects there (checked December 2026).
- **Prebuilt voices.** 30 voices, each with a one-word character. As listed in December 2026:
  - Zephyr Bright, Puck Upbeat, Charon Informative, Kore Firm, Fenrir Excitable, Leda Youthful;
  - Orus Firm, Aoede Breezy, Callirrhoe Easy-going, Autonoe Bright, Enceladus Breathy, Iapetus Clear;
  - Umbriel Easy-going, Algieba Smooth, Despina Smooth, Erinome Clear, Algenib Gravelly, Rasalgethi Informative;
  - Laomedeia Upbeat, Achernar Soft, Alnilam Firm, Schedar Even, Gacrux Mature, Pulcherrima Forward;
  - Achird Friendly, Zubenelgenubi Casual, Vindemiatrix Gentle, Sadachbia Lively, Sadaltager Knowledgeable, Sulafat Warm.
- **The Voice Library.** Hundreds more voices, which you can audition in AI Studio or list with `GET /v1beta/voices`. Its filters:
  - `gender`;
  - `pitch` (low, medium or high);
  - `accent`;
  - `persona` (e.g. "Warm, Friendly" or "Narrator");
  - `contexts` (e.g. "Audiobook" or "News");
  - `language_code`.
- **One dimension per option.** B and C each differ from A along one named dimension, and everything else is held: the same line, and the same style file unless the dimension lives in the style.

| Dimension | How B or C differs from A |
|---|---|
| Timbre | Another voice with the same gender, accent and pitch class (library filters), reading the same style file |
| Age | A voice whose character or persona reads older or younger (e.g. "Mature" against "Youthful"), with the same gender and accent |
| Warmth | The same voice, with only the delivery line of the style changed ("warmer, a hint of a smile") |
| Pace | The same voice, with only the pace sentence of the style changed |

## 2. The Gemini TTS request (what `tts-take.mjs` sends)

```http
POST https://generativelanguage.googleapis.com/v1beta/interactions
x-goog-api-key: <key>
Content-Type: application/json
```

```json
{
  "model": "gemini-3.8-flash-tts",
  "input": [{"type": "user_input", "content": [{
    "type": "text",
    "text": "Brewline takes the order, prints the ticket and closes the till in one tap.",
    "annotations": [{"type": "speech_metadata", "style": "<the whole style prompt>"}]
  }]}],
  "response_format": {"type": "audio", "mime_type": "audio/wav"},
  "generation_config": {"speech_config": [{"voice": "<catalogue voice name>"}]}
}
```

- **The style goes in `speech_metadata`, never in `text`.**
  - In one test, direction pasted into the text was read aloud by 3 of 14 voices: 24–28 s clips instead of 8 s.
  - With the annotation, none of 15 read it aloud.
- **The response.**
  - Walk `steps[].content[]` and take the item whose `type` is `audio`, then base64-decode its `data`.
  - WAV comes back as 24 kHz mono 16-bit.
  - If raw `audio/l16` or `audio/pcm` comes back instead, wrap it in a WAV header (the script does this).
- **The sample rate.**
  - 24 kHz is the default, and the script sends none.
  - The docs now list optional `sample_rate` values (24000, 16000, 8000). 44.1 and 48 kHz returned 400 in earlier tests.
  - Keep the 24 kHz WAV as the master, and resample only in the mix.
- **Retries and load.**
  - The scripts try each request up to 4 times: 429, 5xx and network errors are retried after 3, 6 and 9 s.
  - Any other error fails at once.
  - `--max-attempts N` (1–10) caps the attempts for a strict budget.
  - Four parallel requests ran without a 429. Each clip takes about 4–12 s.
- **Style read aloud despite the annotation:**
  1. shorten the style;
  2. then try another voice.

  `check-take.mjs` catches a short phrase read aloud through its insertion flag (§5), which the length guard misses.
- **Language of the style prompt.** Keep the style prompt in English even when the text is in another language: the provider's docs advise it. Add the native-speaker line to the persona.
- **Same voice in every language?** It often works, but the native listener decides. If they reject it, the owner picks a voice for that language, and you record it in brand pack §7.

## 3. Pace and pauses (measured on one voice and one line, so expect the same direction, not the same numbers)

| Style addition | Length |
|---|---|
| Base style | 8.59 s |
| "Speaking slowly" | +21% |
| "Speaking rapidly" | −28% |
| No style at all | 7.05 s, and flatter |

- Pause tags are weak. `<long pause>` added about 0.3 s, and "leave a two-second pause" was ignored.
- Exact silences between lines come from the timeline (each line's slot and voice offset), not from the model.

## 4. A take's files: provenance, check report, and moving them

A take is three files that share a prefix:
- **`X.wav`:** the audio.
- **`X.wav.json`:** the provenance (text, voice, model, full style, duration, response id, date). It answers two questions that otherwise cost a regeneration: "which read was approved?" and "can we redo this one line in the same voice?".
- **`X.wav.check.json`:** the check report from `check-take.mjs`. A re-check replaces it.

A rejected take moves to the `alt/` inside its round's or line's folder, all three files together, and renamed together so the name says why:

```bash
mkdir -p takes/r1/alt
for f in takes/r1/line-B.wav takes/r1/line-B.wav.*; do
  [ -e "$f" ] && mv -n "$f" "takes/r1/alt/line-B-too-bright${f#takes/r1/line-B}"
done
```

Nothing is deleted. Music options and failed outputs (`*.FAILED.*`) go to `alt/` the same way.

## 5. The transcript check (what `check-take.mjs` does)

- **The request.**
  - `POST /v1beta/models/gemini-3.5-transcribe:generateContent` with the WAV as `inline_data` and the instruction "Transcribe this audio verbatim. Write all numbers as words. Keep the original language and script; do not translate."
  - Use temperature 0 and plain text output: the transcribe model rejects JSON mode.
  - It returns no timestamps. Asking for them, or for JSON, does not work (see §7).
- **Normalisation** (both sides, the same way), so that WER counts words, not spelling:
  - lowercase;
  - Unicode NFKD, then drop all combining marks, so the compare ignores accents, Cyrillic ё/е and Arabic tashkeel;
  - hyphens become spaces;
  - punctuation goes, except apostrophes inside words.
  - **Arabic:** also drop tatweel, unify alef forms, map ى to ي and ة to ه, and turn Arabic-Indic digits into 0–9.
- **WER** is word-level Levenshtein distance ÷ the number of reference words. It must be ≤ 0.1.
- **Insertions:** words the transcript adds. More than 10% of the line's words fails the take as style read aloud, even when the clip's length passes.
- **Digits are never scored.** If the line or the transcript contains digits, the WER and insertion results become items to listen for, and someone checks every number.
- **Casting lines** have no slot. Leave out `--max-sec`, and aim for about 12 s ± 2 s.
- **Exit codes:**

| Code | Meaning |
|---|---|
| 0 | Every check passed |
| 1 | A check failed |
| 2 | Usage, an unreadable input, or setup (no key, a bad base URL) |
| 3 | The API or the network failed. No transcript, so the take is unchecked: never count it as passed. |

## 6. Beyond WER: the model ear-check

WER misses real defects. A transcriber "corrects" what it hears: it writes an acronym as Latin letters, a number as digits, and a misread brand as the nearest dictionary word. That noise hides real errors. So, for every take outside the source language, and for any take that sounds off:

1. **Ask a general multimodal model for an ear-check.** Give it the WAV and the intended text, and ask for:
   - a phonetic transcript in the language's own script;
   - a list of pronunciation issues;
   - an accent score.
2. **Treat its verdicts as noisy.**
   - They flip between runs, especially on case endings and stress.
   - Use the model blind and comparatively ("rank these three takes"), not as a pass or fail.
3. **Confirm any flag with a second, targeted question** ("Is the last word said with its full ending, or a reduced one?") before you act on it.
4. **A native listen is still the gate.** If you cannot listen, or cannot judge the language, list the ear check and the native listen in the hand-off with who does each (`tuff-marketing` hand-off item 5). Never report them as passed.

A model asked for word timestamps from audio, or for A/V sync from a video, is unreliable: in one test it was seconds off. Measure timing from the waveform instead.

## 7. Word and phrase onsets without an aligner

You need onsets to land a visual on a spoken word, or to check a language version's pace against the source. If a forced aligner exists for the language, use it. Otherwise:

- **Phrase onsets.**
  - Cut the clip at energy minima: 10 ms RMS under 30% of the loud level, for at least 30 ms.
  - Transcribe each piece.
  - `silencedetect` alone misses comma boundaries.
- **Word onsets: the prefix/suffix method.**
  1. At each energy dip, transcribe the prefix (start to the dip) and the suffix (the dip to the end).
  2. Align both transcripts to the script with fuzzy matching. Allow for transliteration and a digit-to-word map.
  3. A word's onset is the dip where the prefix stops just short of the word and the suffix starts with it.
- **Cost:** about 40 calls per clip (about 1000 for 24 clips), roughly 20 minutes at 8 concurrent requests.
- **Accuracy:**
  - about ±0.03 s for a word after a pause;
  - about ±0.15 s inside continuous speech.
- **Prefix-only results run late** for a word with internal dips, because the transcriber drops partial words. Use the suffix as well.
- **Tie a sync finding to the render you actually checked.** Snapshot the time map used for each render. A frame match of each frame against the source cut proves which map was rendered.

## 8. Porting to another engine

Map these, then keep every check above unchanged:

| Concept | What to find in the engine's docs |
|---|---|
| Voice | A voice id from the catalogue. Never rely on a default. |
| Style prompt | An instruction or "style" field, separate from the spoken text. If the engine has none, use its own prosody controls and keep direction out of the text. |
| Pronunciation | A phoneme or alias feature (SSML `<phoneme>` or `<sub>`, or a pronunciation dictionary), or a respelling in the spoken text |
| Output | WAV or PCM at the engine's native rate. Resample only in the final mix. |
| Auth | A key in a header, read from an environment variable or an env-named file, never in a URL |

## 9. Key handling

- **Where the key comes from:**
  - Preferably from the file named by `GEMINI_API_KEY_FILE`. A value set inline on a command line (`GEMINI_API_KEY=… node …`) can show in shell history and in process listings.
  - Otherwise from `GEMINI_API_KEY`.
- **The file** holds one bare key line, or a `GEMINI_API_KEY=` line (an `export` prefix and quotes are fine). Read nothing else from it.
- **Sending the key:** as a request header from inside the process.
  - Never as a `curl -H` argument: process arguments are visible to `ps`.
  - Never as a `?key=` query string.
- **On an error:** print the HTTP status and the first 300 characters of the response body, with every occurrence of the key replaced by `***`. Some APIs echo the key in an "invalid key" message. Never print request headers, and never echo the key file's content.
- **Never** write the key into a provenance file, a manifest, a `.env` in the repo, a test fixture or a commit.
