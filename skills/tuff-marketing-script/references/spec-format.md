# Script spec format

Part of `tuff-marketing-script`: the layout of a script spec, the row line the film builder reads, source lines, a
worked example and every option of `scripts/check-spec.mjs`.

## Name and place

One spec per cut, in the marketing working folder (brand pack §11), named `<cut>-script-v<N>.md`
(`hero-en-script-v2.md`, `owner-en-script-v1.md`). Each cut has its own key: `hero-en`, `owner-en`, `hero-ru`. A new
draft is a new version; an approved one is never overwritten (`tuff-marketing`). A draft written on assumptions says
so in its title (`tuff-marketing`).

## Layout, in order

1. **Title and State:** version, date, and what changed since the last version and why (quote the owner's feedback).
2. **How it fits:** runtime, narrated words, pace, cut shape, and the choices this cut makes (spoken stats or not,
   spoken vision and mission or not, montage rows).
3. **Locked wording:** each §1 line copied verbatim, with the row it lands in.
4. **Callbacks:** one line each, setup row → payoff row ("R1 paper tab → R7 clean ticket").
5. **Feature wall** (if the cut has one): tile labels in waves, one wave per block, each label ≤ 4 words, §3 claims
   only. The name sits in the centre with "and more" under it, then a long hold.
6. **The script:** one table per burger layer, each followed by its source lines. The headings name the layer for
   the builder and say "never on screen".
7. **Claims:** each claim as used, the §3 entry or source it comes from, and its status.
8. **Owner questions:** each judgment call or assumption (feature order, audience) with the recommended answer.

## The row line

| Cell | Holds |
|---|---|
| Row | `**R<n>** m:ss-m:ss`. Rows run back to back: each starts where the last one ended. |
| Narration [words] | The line in double quotes (or the language's own quote marks), then `[n]`, its word count. A silent row writes `—` and no count. |
| On screen | Each card in backticks, several joined with ` · `. A stat card carries a footnote mark after its closing backtick. |
| Picture | Notes for the film builder: what moves on which word, which callback is set up or paid off, `KEEP` (from an approved cut) or `NEW`. |

- **Counting rule:** a word is a whitespace-separated token containing a letter or a digit. `a.m.,` is one word,
  `2,000+` is one, `—` is none.
- **Every line starting `| **R` is a row.** Alternatives, cut lines and notes go in prose or in a table whose lines do
  not start that way.
- **Keep row ids stable inside a version cycle** so owner notes ("R6 runs long") stay valid. A row inserted between R6
  and R7 is `R6a` until the next clean version renumbers. **Renumbering stops at the first film build:** from then on
  ids are frozen, and a new row takes the highest id ever used + 1 (`tuff-marketing-film`, timing model).
- **On-screen copy equals the cards.** If the film needs a different string, change the spec first.

## Source lines

Every stat card ends with a footnote mark (¹, ², …). Under that layer's table, one line per mark:

```
¹ <publisher>, <title>, <year>, <population>
```

The source line is on-screen copy, shown small on the same card as its stat, and exempt from the 7-word card limit.
The population is the one the source measured; the narration and the card never widen it. Every mark needs its line,
and every line needs a mark; the check fails either way, and on a line without four comma-separated parts and a year.

## Worked example: a 58-second short cut

*Invented example (Brewline, a fictional café till app): never reuse its claims, stat or source.*

**Locked wording** (from Brewline's invented brand pack §1): tagline "The till that knows your café." (R5, R9) ·
vision "Every order right, every barista quick, every café sure of its numbers." (R8 lands on its first clause) ·
domain and call to action `brewline.example` · "Book a demo" (R10).

### Top bun (builder map, never on screen)

| Row | Narration [words] | On screen | Picture |
|---|---|---|---|
| **R1** 0:00-0:05 | "At eight a.m., the queue is out the door." [9] | `The 8 a.m. rush.` | Time-lapse queue. A paper tab blows off the counter (pays off in R7). NEW |
| **R2** 0:05-0:10 | "Tickets get lost. Orders come out wrong. Regulars wait." [9] | `Lost tickets.` · `1 in 5 orders remade.`¹ | Icons drop onto the counter, one per sentence. Source line small under the stat. |
| **R3** 0:10-0:17 | "Most tills are made for every shop. So we made ours for cafés." [13] | `Made for cafés.` | A generic till greys out; the bar screen lights up on "cafés". |
| **R4** 0:17-0:24 | "Cafés don't need another screen. They need one that knows the menu." [12] | — | The reveal. Calm read. The menu board resolves into the app. |
| **R5** 0:24-0:29 | "Brewline. The till that knows your café." [7] | `Brewline` · `The till that knows your café.` | Logo lands on "Brewline". Calm read. |

¹ Invented Example Institute, Brewline Queue Study (invented), 2026, 12 fictional cafés in one invented city

### Patty: every order right (builder map, never on screen)

| Row | Narration [words] | On screen | Picture |
|---|---|---|---|
| **R6** 0:29-0:36 | "No rush: every order lands on the bar in the order it was taken." [14] | `In order. Every time.` | Word play on R1's "rush". The ticket slides from the till to the bar screen. |
| **R7** 0:36-0:43 | "Milk, size, extra shot: it's all on the ticket, so nothing gets remade." [13] | `Nothing remade.` | Callback: R1's paper tab returns as a clean on-screen ticket. |
| **R8** 0:43-0:49 | "For your café: no ticket goes missing. Every order is right." [11] | `Every order is right.` | The sell line, landing on the vision clause. The queue from R1 is gone. |

### Bottom bun (builder map, never on screen)

| Row | Narration [words] | On screen | Picture |
|---|---|---|---|
| **R9** 0:49-0:53 | "Brewline." [1] | `The till that knows your café.` | Lock-up. Calm read. |
| **R10** 0:53-0:58 | — | `brewline.example` · `Book a demo` | End card, music only. |

**Callbacks:** R1 "rush" → R6 "No rush"; R1 paper tab → R7 clean ticket; R1 queue → R8 empty counter.

**Claims** (all invented): "every order lands on the bar in the order it was taken" and "it's all on the ticket"
would each need a §3 entry marked built; the R2 stat would need its source checked by the owner.

**Owner questions:** add the spoken mission before R9 (+6 s)? Recommended: no, keep the short cut at 58 s.

Check: `--total 0:58 --calm R4,R5,R9` with the invented brand pack passes; 89 narrated words, about 1.5 words/s.

## Running the check

```bash
node <this skill>/scripts/check-spec.mjs <spec.md> [options]
```

| Option | Default | Meaning |
|---|---|---|
| `--brand-pack <file>` | none | Reads §1 locked lines (the Wording column) and §4 never-say (first column; quoted or backticked phrases one by one, otherwise the whole cell). Cells that are empty, start with "e.g." or say TBD are skipped. |
| `--never-say <file>` | none | Extra phrases, one per line, `#` for comments. Use one per language, and list the joined forms of languages whose words join (Arabic `الفوري` as well as `فوري`). |
| `--total m:ss` | none | Fails if the last row does not end there (±0.5 s). |
| `--wps <n>` | 2.5 | Brisk reading speed, words per second. |
| `--calm R4,R9` | none | Rows read calm. |
| `--calm-wps <n>` | 2.0 | Calm reading speed. |
| `--settle <s>` | 1.0 | Minimum quiet after the voice (0.15 s + 0.85 s). |
| `--max-card-words <n>` | 7 | Longest card allowed. Source lines are not cards. |
| `--clips <file.json>` | none | Measured clip lengths, `{"R8": 4.1}`, used instead of the words/s estimate. Required for Arabic and other joined-word languages. |
| `--locked-sim <n>` | 0.6 | Word-level similarity at which a non-verbatim text counts as a partial or paraphrased locked line. |
| `--budget-wps <n>` | 1.5 up to 2 min, 1.9 above | The word-budget guide behind the WARN. |

**Matching.** Never-say phrases match whole words, case-insensitive, in any script, so `$25` never matches `$250`.
A phrase ending in a Latin letter also catches its simple inflections (`instant` catches `instantly` and `instants`,
not `instantaneous`); list other forms yourself. Locked lines pass when their words appear in full and in order in
the narration or across a row's cards (case and punctuation are not compared); a near miss fails.

| A FAIL says | Fix |
|---|---|
| `needs ≥ N s` | Cut explanation in that row, or lengthen it and re-time the rows after it. Never lower `--wps` to pass. |
| `declares [n] words, counted m` | Recount with the counting rule; the budget reads the bracket. |
| `gap or overlap` | Make each row start where the previous one ends. |
| `card … has N words` | Shorten the card; the narration carries the rest. |
| `footnote ¹ has no source line` / `is never used` / `is not "<publisher>, …"` | Add or fix the source line, or remove the stray mark or line. |
| `never-say phrase` | Rephrase with §4's "say instead" column (tone only; a capability still needs §3). |
| `partial or paraphrased locked line` | Use the §1 line whole and verbatim, or write a line that doesn't echo it. |
| `runtime … does not match` | Re-time, or ask the owner whether the target changed. |

A `WARN` line (word budget) never changes the exit code: cut explanation or confirm the length with the owner.
Exit 0 is PASS, 1 is FAIL, 2 is a usage or file error. Paste the summary line and the PASS into the hand-off.
