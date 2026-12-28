# Narration in another language: what the checks miss

Part of `tuff-marketing-languages`. Generating, casting and mixing belong to `tuff-marketing-voice-music`. This file
covers what changes when the narration is not in the source language.

## 1. Why WER misleads

Transcription models normalise what they hear before you compare it with the script:
- they drop vowel marks (Arabic tashkeel), so a wrong case ending transcribes exactly like the right one;
- they write digits for spoken numbers, "AI" or "IT" for a spoken acronym, and brand names in another spelling or
  script;
- in a language written in two alphabets they answer in either one, and change between rows;
- they quietly repair swallowed words and reduced endings into the expected form.

So WER fails in both directions. Spelling noise makes good takes look bad, which trains people to ignore the score,
and real misreads pass with a low WER. A WER pass is necessary, never sufficient.

## 2. The check stack, per take

1. **Fit and WER**: `tuff-marketing-voice-music`'s `check-take.mjs`, with `--text` set to the `say` text and `--wps` to
   this language's measured words/s (§5).
2. **Ear check by a second model.** Give a general audio model the WAV. Ask for a phonetic transcript in the target
   script (not a normalised one), a list of issues (wrong stress, wrong vowel, swallowed words, colloquial forms,
   accent) and an accent score. Its verdicts are noisy: confirm each flag with a targeted second question ("Is the
   final vowel of word 3 /a/ or /u/?") before acting.
3. **Model judges only blind and comparatively.** A model asked to rate case endings or accent flip-flops between
   runs. Use it to rank candidate voices or takes against each other, unlabeled, and report the result as weak
   evidence.
4. **A native listen is the gate.** List what the native should listen for: names, numbers, the tagline, every
   respelled word (§3).

## 3. Say and show

Keep two texts per narration row:

| Field | Used for | Contents |
|---|---|---|
| `show` | On-screen cards, subtitles, the strings table | Correct orthography, as a reader expects it |
| `say` | TTS input only | Respelled for the engine: vowel marks, numbers spelled out, acronyms expanded or moved, a synonym or a reordered sentence where the engine misreads |

The voice skill's `tts-take.mjs` and `check-take.mjs` each take a single `--text`: pass `say` there. `show` goes to the
strings table, the cards and the subtitles. `say` never reaches the screen or the subtitles. Every difference
between the two goes on the native-review list.

**Fix the text, not the take.** When the same misread comes back across takes, rewrite `say`: reorder the
sentence, swap a synonym, move the acronym. Redraw takes only for random defects such as a reduced ending in one
take.

## 4. Language traps, as illustrations

These are examples of the kind of defect to expect, not a complete list. Each language and engine has its own.
Record the ones you find in brand pack §9.

**Russian**
- «ИИ» (AI) opening a clip or before a word starting with и is heard as the conjunction «и». Restructure it, for
  example «ИИ-сервисы» instead of «ИИ-инструменты», or «Готовит ИИ, решает учитель» instead of opening with «ИИ».
- Final adjective endings can reduce: «лучшая» comes out as «лучше». Redraw until the full ending is clearly heard.
- «-ого» is sometimes voiced with a hard [г] instead of [в], and short prepositions get swallowed («возведём [в]
  квадрат»). These are invisible in a normalised transcript.

**Arabic**
- Sentence-initial «وقرابة» was read with a fatha even with the damma written. Rewording it to «وما يقارب» fixed
  it, where redrawing did not.
- The imperative «اكتب» at the start of a sentence came out colloquial (*iktib*) instead of Modern Standard Arabic. A
  different sentence order fixed it.
- Case endings need a native listen. The transcript can't show them.
- The transcriber rewrites the brand name in its own spelling. That shows up as WER residue, not as an error.
- Length: Arabic ran about 17–20 % longer than English, mostly from a long, repeated term for "AI". Trim with
  pronouns and shorter references where the native reviewer allows. Never speed the voice up.

**Uzbek (a language with two live alphabets)**
- Three spellings are in use: the 2026 Latin alphabet (ö, ğ, ş, ç, tutuq belgisi ’), the legacy Latin (oʻ, gʻ,
  sh, ch) and Cyrillic. **Pick one per production, for `say`, `show`, the cards and the UI strings alike, and
  record it in §9.** Follow the product's own strings where they exist: converting them is a second source of
  truth nobody asked for.
- The transcriber replies in any of the three. Score with `check-take.mjs --lang uz`, which folds all three,
  every apostrophe mark and digits into one comparison form — for the score only, never for the text.
- Hand-written Uzbek in the new alphabet is the one thing to check mechanically: run the product's own
  alphabet converter over your text and confirm it is idempotent. On one film that caught two words an eye
  review and a digraph grep had both missed.
- Word order: Uzbek is postpositional and verb-final, so a clause's key word usually lands later than in
  English. That is a retiming matter, not a wording one: see `retiming.md` §7.
- Fonts: the 2026 letters need the latin-ext subset. Check the film's faces before the first render.

**Any language**
- Numbers and dates: spell them out in `say`, including gender and case agreement of numerals.
- Abbreviations and product names: decide one spoken form per language and record it in the glossary.

## 5. Pace per language

Words per second is not comparable between languages: word length, clitics and compounding differ. Measure the
chosen voice per language as the median words/s and characters/s over approved takes. Set that language's row
ceiling from the measurement, and pass the rate to the take check. A language that measures faster gets a higher
ceiling than the source. Re-measure when the voice or its style prompt changes.
