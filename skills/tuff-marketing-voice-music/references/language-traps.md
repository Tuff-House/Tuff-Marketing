# Language traps in TTS narration: the method, with examples

Part of `tuff-marketing-voice-music`. The examples below were heard on Gemini TTS in production. Another engine will have different traps, but the same method finds them. Keep each production's own trap list in brand pack §9 ("Per-language wording rules and known traps"), so that the next cut starts from it.

## The method

1. **Predict before generating.** Read each line the way an engine might. Mark:
   - acronyms;
   - coined brand names, especially those that sit close to a dictionary word;
   - numbers, dates and prices;
   - a short word that opens a clip;
   - a word whose ending carries grammar (case, gender, number);
   - imperatives and particles at the start of a sentence.
2. **Respell for the engine; keep the screen text correct.**
   - **First,** add a pronunciation line to the style prompt, e.g. "Brewline is said BROO-line". In a non-Latin language, write the brand in that script, and say how any Latin letters are read.
   - **If the engine still misreads,** change the spoken text only:
     - respell the word;
     - write the number out as words;
     - move the word away from the start of the clip;
     - or reorder the sentence.
   - On-screen text, subtitles and the deck keep the correct spelling. Record each respelling next to its line, so that nobody "fixes" it back.
3. **Check beyond WER.**
   - Read the transcript in the language's own script.
   - Run the model ear-check (`tts-takes.md` §6) as weak, comparative evidence.
   - **The native listener is the gate.** Before generating a whole language, generate two or three lines and get a native listen.
4. **Budget the length.** Most languages run longer than English. Trim words with the translator, and never speed up the voice.

## Russian (examples)

- **«ИИ» (AI) heard as the conjunction «и».** This happens before a word that starts with и, or when «ИИ» opens a clip.
  - Fix the text, not the take: «ИИ-инструменты» → «ИИ-сервисы», and «ИИ готовит отчёт» → «Отчёт готовит ИИ».
  - Add «ИИ» is read as и-и to the style.
- **Reduced endings.** A final «лучшая» or «лучшей» comes out as «лучше» in some takes. Redraw until the transcript shows the full ending, then confirm it by ear.
- **«-ого» voiced with a hard [г]**, as in «каждого» or «рабочего». It should be [в]. Redraw, and flag it for the native listener.
- **Swallowed short words.** A preposition such as «в» or «к» disappears between similar consonants. Redraw, or reword so that it is not squeezed.
- **Why WER hid these:** the transcriber wrote "AI" or "IT" for «ИИ», and digits for numbers. That noise covered the real defects.
- **Length:** Russian ran longer than English. Expect more lines to need a reword to fit.

## Arabic (examples)

- **Length:** about 20% longer than English across a full film, mostly because of long repeated terms (e.g. «الذكاء الاصطناعي», "artificial intelligence"). Agree on shorter wording with the translator. Never speed the voice up.
- **Case endings.**
  - The engine put a fatha on a sentence-initial «وقرابة» even with a damma written.
  - Rewording to «وما يقارب» avoided it.
  - When a vowel ending stays wrong, change the word, not the diacritics.
- **Register slips.** An imperative at the start of a sentence (اكتب) came out colloquial: *iktib*. A different word order fixed it.
- **The transcriber's limits.**
  - It writes no tashkeel.
  - It respells a coined brand name as the nearest dictionary word. Leftover WER on those words is spelling, not error.
- **Model judges flip-flop** on case endings between runs. Use them only blind and comparatively, to rank takes or voices.
- **Phrase timing:** cut the clip at energy minima and transcribe each piece (`tts-takes.md` §7). Silence detection alone misses comma boundaries.
- **The brand name:** write it in Arabic letters in the pronunciation line, plus how its Latin letters are said. Have the native listener check how the brand sounds.

## English and other Latin-script languages

- **A coined brand name close to a dictionary word gets read as that word,** and transcribed as it too. A transcript cannot prove stress, so a person listens to every line that says the brand.
- **Numbers, prices and dates.** Spell them out as they should be spoken: "twelve ninety-nine", not "$12.99". Decide "one hundred" against "a hundred" once, and keep it.
- **Acronyms:** decide whether each one is spelled out ("P-O-S") or said as a word, and write that into the style.

## Adding a language

1. Copy the style prompt and add the native-speaker line. Keep the direction in English (`tts-takes.md` §2).
2. Generate two or three lines that hold the brand name, a number and the longest sentence.
3. Run `check-take.mjs --lang <code> --wps <median>`, then the ear-check.
4. Get a native listen, then write that language's traps into brand pack §9 before generating the rest.
