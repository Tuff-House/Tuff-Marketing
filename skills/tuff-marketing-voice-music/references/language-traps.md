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

## A language written in more than one alphabet (Uzbek as the example)

Uzbek is written three ways: the 2026 Latin alphabet (ö, ğ, ş, ç and the tutuq belgisi ’), the legacy Latin
spelling (oʻ, gʻ, sh, ch) and Cyrillic. The traps below are what that costs, and the same ones appear in any
language with a live alphabet reform or two scripts (Serbian, Kazakh, Azerbaijani).

- **The transcriber answers in whichever alphabet it likes,** and changes its mind between rows: legacy Latin for
  most of a film, Cyrillic for one row. Raw WER then reads 0.4–0.9 on takes that are word-perfect.
  - Score with `check-take.mjs --lang uz`. It folds all three spellings, every apostrophe mark and digits into
    one comparison form (`scripts/text-fold.mjs`), **for the score only**.
  - On a 24-row film that moved the median WER from 0.36 raw to 0.02 folded, and the rows above the 0.1 gate
    from 23 to 6: six rows to listen to, instead of twenty-three to argue about.
- **Pick one spelling per production and write it everywhere:** the same alphabet in `say`, in `show`, on the
  cards and in the product's own strings. Record the choice in brand pack §9. Mixing them inside one film is
  what makes a reviewer distrust the whole table.
- **The spelling is not a read.** Two spellings of the same two lines gave transcripts identical in content; the
  clip lengths differed by 0.1–1.0 s, and a retake closed the gap. That was take-to-take variance. Never pick a
  spelling to change the read; change the style prompt or the words.
- **Digits.** The transcriber writes "7500" where the line has words, and words where the line has digits.
  Spell every number out in `say`, and keep the digit flag's ear check.
  - **A number fold must never make two amounts equal.** Uzbek drops the "bir" that *opens* a phrase ("bir
    ming" = "ming"), but the same word inside a compound is a digit: "yigirma bir ming" is 21,000, and dropping
    it there scores a read of 20,000 as perfect. The fold drops it only at the start of a phrase — after a word
    that is not itself a number word — and only before a whole "yuz" or "ming", never a prefix of "yuzaki".
  - **Only a standalone whole number is expanded into words.** Expanding each digit run on its own loses a
    fraction's leading zeros: "0,05" and "0,5" both become "nol besh", and a read of the wrong amount scores
    0. A number written with a "." or "," next to digits — a decimal, a grouped "1.000", or a fraction written
    without its leading zero (".05", ",5") — keeps its digits instead, with the separator written out as a
    marker word so it survives the punctuation strip. Two different written amounts then cannot produce the
    same tokens. Such a number no longer matches its spoken words, which is the safe direction: a false
    mismatch only sends a number to the ear, where the digit flag sends every number anyway. A false match
    hides a wrong price.
    - **Match the whole numeric form, never a digit run inside it.** A rule that falls back to "any digits" is
      what makes ".05", ".5" and "5" all read "besh". Recognise the complete form — sign, digits, separators —
      before the fallback.
    - **The sign is part of the amount.** The punctuation strip drops a "-" or a "−" (U+2212), so "-0,05" and
      "0,05" compare equal unless the sign is kept as a marker word ("minus"). It counts as a sign only
      directly before a digit and with no letter or digit in front of it, so a range ("5-7") and a hyphenated
      name ("COVID-19") are left as they were.
    - **A separator only joins a number when a digit follows it with no space,** so ordinary sentence
      punctuation is safe: "besh. 5" and "5. besh" still agree. The cost is that a "." straight after a word
      ("yil.5") reads as a decimal point and mismatches "yil. 5" — a false mismatch, which is the price of not
      letting "narx.05" and "narx.5" land on the same tokens.
- **A geminate stop reads as a pause.** The doubled q in «töqqiz» is a ~0.12 s silence, so a silence detector
  counts it as a phrase break. A gap count is not a phrase count: corroborate a candidate split by checking that
  letters-per-second is consistent either side of it before you anchor a beat there.
- **Vowels the transcript can't show.** ö heard as u (börni → burni) transcribes as a plausible word. It goes on
  the listen list, like a wrong Arabic case ending.
- **An acronym with an Uzbek suffix** («AI’dan») comes back as two words ("AI dan"). That is the transcriber's
  convention, not a misread; the fold splits the written acronym and its suffix into the same two tokens, so
  both sides read alike. The rule counts **capitals in any alphabet**, so «MÇJ’dan»,
  «MCHJ’dan» and «МЧЖ’дан» all split the same way; an ASCII-only rule splits only one of the three and the
  other two cost two errors each. Two capitals are the threshold, so a legacy «Oʻn» or «Gʻoya» is left alone.
- **Length.** One Uzbek film's narration measured about 2.1 words/s against 2.5 for English. Measure it per
  language (§5 of `tts-language-traps.md` in `tuff-marketing-languages`) rather than assuming the source rate.
- **Fonts.** The 2026 letters need a face with the latin-ext subset. Many display and handwriting faces are
  latin-only, so ö and ş fall back or disappear. Check coverage before the first render, not after.

## English and other Latin-script languages

- **A coined brand name close to a dictionary word gets read as that word,** and transcribed as it too. A transcript cannot prove stress, so a person listens to every line that says the brand.
- **Numbers, prices and dates.** Spell them out as they should be spoken: "twelve ninety-nine", not "$12.99". Decide "one hundred" against "a hundred" once, and keep it.
- **Acronyms:** decide whether each one is spelled out ("P-O-S") or said as a word, and write that into the style.

## Adding a language

1. Copy the style prompt and add the native-speaker line. Keep the direction in English (`tts-takes.md` §2).
2. Generate two or three lines that hold the brand name, a number and the longest sentence.
3. Run `check-take.mjs --lang <code> --wps <median>`, then the ear-check.
4. Get a native listen, then write that language's traps into brand pack §9 before generating the rest.
