# Glossary, banned terms and on-screen wording per language

Part of `tuff-marketing-languages`. `tuff-marketing-script` writes the transcreated script. This file covers the
per-language word decisions that the script, the UI strings, the cards, the subtitles and the deck must all share.

## 1. Where it lives

Brand pack §9 holds, per language: status (live or coming soon), the glossary file, the native reviewer, and the
wording rules and traps. A glossary entry has one approved term per product concept, the renderings that are banned
and why, and who approved it. Example for a fictional café point-of-sale app, Brewline:

| Concept (source) | Language | Approved | Banned, and why | Approved by |
|---|---|---|---|---|
| "tab" (an open bill) | ar | «الحساب المفتوح» | «التبويب»: the browser-tab sense | owner, native reviewer |
| "tip" (for the staff) | ru | «чаевые» | «совет»: "tip" in the sense of advice | native reviewer |

One glossary feeds every output. A deck or subtitle track that coins its own word for a feature contradicts the
film.

**Seed it from the product's own locale files.** Before the native reviewer starts, pull the target language's
strings out of the product (`<locale>.json`, `.po`, `.strings`, a translations table) and put every term the film
will name on screen into the glossary with the product's wording as the approved term. That is wording a team
already shipped and that users already read; coining a second word for the same button in the film is how a deck,
a film and a screenshot end up disagreeing. Where the product's wording is wrong, the reviewer says so and the
**product** is the thing that changes; until it does, the film matches what is on the screen. Record each entry's
source (file and key) so the next cut can diff it.

## 2. Find the traps: the method

For every term on screen or in narration, the native reviewer checks the following. The examples come from real
Arabic UI reviews and show the kind of trap to look for. Each language has its own.

| Check | Example trap (Arabic) |
|---|---|
| Does the word have a second, alarming or comic sense? | «للقلب» for "to flip (a card)" reads as "for the heart": use «اقلب البطاقة». «معرّضون للخطر» for people "at risk" (falling behind) reads as "exposed to danger": use «متعثّرون». «موقوف» for a blocked item means a detained person: use «معلّق». |
| Is it a calque of a technical phrase? | «الكتابة الآلية» for "AI writing" reads as "typing". Never use it; name the AI explicitly and let the native reviewer word it. |
| Does the language split one source word into two? | "class" and "grade" are different words: «صف» is the grade (year level), «فصل» is the class (a group). "Two grade-8 classes" is «فصلان من الصف الثامن», not «صفّان من الصف الثامن». |
| Does word order attach a modifier to the wrong noun? | «ملخّص الأسبوع الذكي» attaches "smart" to "week". Write «الملخّص الذكي للأسبوع». |
| Register and gender | A label on a screen whose user is a woman takes feminine forms. A neutral verbal noun («إكمال الجملة») is safer for kind labels than a masculine imperative. |
| Does a "feature is off" word mean "broken" or "stopped"? | Use «معطّل» for disabled. «متوقف» suggests stopped or broken. |
| Playful product names | A word for "boss" can be a famous sports club's nickname or mean a political leader. The owner picks the term and it is recorded. |

## 3. Overflow: shorten our own copy, fit the product's

Two kinds of text overflow, and they take opposite fixes. Decide which kind the element is before you touch it.

| Kind of text | Example | When it overflows |
|---|---|---|
| **Our own copy**: cards, overlays, chips, captions, the end card | a "Today" chip we drew, a headline card | **Shorten first**, without changing what it says. Then a per-language constant for width or line breaks |
| **A label that reproduces the product UI**: a rebuilt screen, a 3D screen, a captured screen's overlay | the "orders today" line inside a rebuilt Brewline screen | **Keep the product's wording** and fit it with a per-language type size or width. Shortening it makes the film show a screen the product does not have |

- **Shortening never changes the meaning.** A Russian chip reading «Сегодня» ("Today") must not become «Сдано»
  ("Submitted") just because it is shorter.
- On one film, nine localized keys were shortened during layout work to clear overlaps, and the overlaps came back
  as a review finding: the screens no longer matched the app. The fix was to restore the product's wording and give
  those two languages their own type size. **Per-language type size is the normal fix, not the exception**; shrinking
  one label by 1–2 px is invisible to a viewer, and wrong words are not.
- **One spelling of a term across cards and screens.** A concept keeps a single rendering everywhere it appears —
  narration, card, rebuilt screen, subtitle, deck — including its alphabet and its capitalisation. Two spellings of
  the same word in one frame is the defect reviewers find first.
- After any type-size or width constant, re-render every approved master and pixel-diff it (`qa-and-review.md` §3):
  the component is shared.

## 4. Demo data and local facts

- People's names in demo data fit the whole target audience, not one region, tribe, class or religion within it. The
  owner confirms the policy once; record it in §9.
- Local facts must hold: the working week (Sunday to Thursday in several Gulf countries), date and time
  formats, currency and its position, decimal and thousands separators, and the digit style (§9).
- Prices and claims follow brand pack §3 and §8 in every language. A translated claim is still the approved claim,
  worded within its status.

## 5. Language status and disclosure

- §9 says live or coming soon; §3 may list the language as a claim with status built, rolling out or planned.
  "Planned" and "coming soon" are treated the same: not live. A film or deck that shows translated product screens
  implies the language is live.
- If it is not live, the owner decides. The default recommendation is source-language screens with translated
  narration and cards. The alternative is translated screens with an end card "<Language> coming soon". Words such
  as "now in <language>" or "available in <language>" never appear unless §9 says live.
- In a mirrored (RTL) film, source-language screens are pictures: they are flipped back, never shown mirrored.
- The end card's language list matches §9 exactly.

## 6. The native-review list (goes to the human reviewer, then the owner)

- Locked lines new to this language: the proposed transcreation and its back-translation, for the owner's approval.
  Once approved, the wording goes into §9 and is used verbatim from then on, like the source line. A locked line
  that §9 already holds for this language is not re-transcreated or re-reviewed.
- Every glossary term used, and any new term coined for this version.
- Every `say` respelling that differs from `show`.
- Anything translated literally, every number with agreement, and every name.
- The reviewer edits the strings table directly or returns a change list. Changes land before the final render, and
  the change log is kept with the review.
- Reviewer `TBD` in §9: follow the hub's owner-not-reachable rule. Log the open question in `owner-questions.md`,
  mark the version "written on assumptions", and say in the hand-off that the native-review gate could not pass.
