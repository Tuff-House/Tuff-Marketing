---
name: tuff-marketing-script
description: Use when writing, revising, shortening or transcreating the script of a promo, investor, explainer or sales film, a teaser, a role cut or a single-feature cutdown; when writing narration (voice-over) lines, on-screen cards, source lines, an end card or a feature wall; when writing sales copy in a film's voice, such as ad headlines, social captions, landing-page lines or demo invitations; when preparing a live talk track, a booth or walk-up pitch, or answers to follow-up questions for a film or a demo; when a draft reads like a feature list, shows chapter cards or "Why?" stops, or runs long after translation; or when unsure how fast a narrator reads, how long a script row should run, or how to lay out a script spec.
---

# Tuff Marketing: promo script

## Overview

A promo script is a seasoned sales professional's pitch in **burger shape**. The problem and the vision open it,
each product block lands on one clause of the vision, and the mission and the close finish it. Every line sells a
benefit to a named buyer, never a bare feature.

**Core principle:** the framework is the hidden spine. Viewers feel one story; they never see chapters.

**REQUIRED BACKGROUND:** `tuff-marketing`. It defines the brand pack, how its sections rank (§3 is the only source of
capability claims), the shared rules and what to do when the owner can't be reached. This skill does not repeat
them; "§N" below means that section of the project's brand pack.

**Examples** are invented for Brewline, a fictional café till app, and labelled where they appear. Never reuse
their claims; where a real number would go they show a slot such as `<time from §3>`.

**If `references/` and `scripts/` are not beside this file,** your platform copied `SKILL.md` on its own. They are in the
Tuff Marketing repo checkout (`Tuff-House/Tuff-Marketing`), under `skills/tuff-marketing-script/`; clone or pull it, and
run the scripts from there.

## When to use, and the neighbours

Use it for the words: any cut of a film, its narration and cards, written sales copy in the same voice, the
transcreated script of another language, and the live talk track.

| Not this skill | Use |
|---|---|
| Building, timing or rendering the film from the spec | `tuff-marketing-film` |
| Casting the narrator, generating takes, music, the mix | `tuff-marketing-voice-music` |
| A .pptx deck from the film and product docs | `tuff-marketing-deck` |
| Building another language's film, subtitles or a right-to-left version | `tuff-marketing-languages` |

## Quick reference

| Item | Rule |
|---|---|
| Structure | Top bun (problem → why us → reveal → vision) · one patty per vision clause · bottom bun (mission → feature wall → lock-up → end card) |
| Framework on screen | Never: no chapter cards, no ring diagrams, no "Why us?" lines |
| Hand-offs | Word play, callbacks, match cuts |
| A line | One benefit or concrete promise, plain words, under ~20 words, said to the buyer |
| Per block | One role, one sell line, landing on its vision clause |
| Cut shape | ≤ 90 s short cut · 90–120 s short cut + mission line if it fits · ≥ 2 min full burger |
| Narrator pace | Brisk ≈ 2.5 words/s; calm punchlines ≈ 2.0 words/s |
| Row length | Voice + ≥ 1 s of quiet (0.15 s + 0.85 s settle), rounded up to whole seconds |
| Word budget (a guide) | Long cut ≈ 1.9 narrated words per second of runtime; short cut ≈ 1.5 |
| Cards | ≤ 7 words; on-screen copy equals the spec's cards, word for word |
| Source line | `¹ <publisher>, <title>, <year>, <population>` under the layer table |
| Over length | Cut explanation; never cut the settle, never speed the voice up |
| Claims | §3 only; shorter, never stronger; a stat never widens its population |
| Transcreation | Runtime grew ≈ +9 % (Russian), ≈ +17 % (Arabic); time joined-word languages from takes |
| Owner options | One recommended version + at most two named alternatives |
| Check | `node <this skill>/scripts/check-spec.mjs spec.md --brand-pack brand-pack.md --total m:ss` |

## Before the first line

Get these answers from the brand pack or the owner, then **wait for them**. Owner unreachable: use the hub's
fallback (`owner-questions.md`, the version marked "written on assumptions").

1. **Who watches, and which market** (§2). Product docs say where the product runs today, not who the film is for; a
   script built on a guessed audience gets thrown out whole.
2. **What the headline product is.** The owner names it. Sell it in full depth; a supporting capability never takes
   the reveal.
3. **Target length.** The owner sets it, and it picks the cut shape below.
4. **Feature order.** The owner's brief. With none, ask, and meanwhile assume the user-journey order the product docs
   (§11) describe, never their table of contents. Mark it as an assumption in the spec.
5. **The fixed words:** §1 locked lines (including the domain and call to action), §3 claims, §4 never-say.

If an owner-approved script exists, copy its shape and rhythm, not its lines.

## The burger

| Layer | Beats, in order | Lands on |
|---|---|---|
| Top bun | the problem, each pain with one sourced fact → **why us**: the general tools were built for everyone, so we built ours for the buyer's world → the reveal (who we are + the §1 tagline) → the vision | "Our vision: …" (long cuts) |
| Patty, one per vision clause | one role or job; its features in the order that person meets them; one sell line framed for the buyer | that vision clause, said plainly |
| Bottom bun | "Our mission: …" (long cuts) → the feature wall ("… in one platform. And more.") → lock-up → end card (§1 domain and call to action · §9 languages) | the lock-up |

If the vision has no clauses to land on, use the buyer's top worries from §2, one per patty.

| Runtime | Shape |
|---|---|
| ≤ 90 s | **Short cut:** one problem fact → why us → reveal → one block → lock-up → end card. The block may carry several features, in the order that person meets them, and lands on one vision clause. Offer the spoken mission to the owner as an option. |
| 90–120 s | The short-cut shape, plus the mission line if it fits. |
| ≥ about 2 min | The full burger. Vision and mission spoken, introduced by "Our vision:" and "Our mission:", verbatim from §1. |

A rolling-out feature appears in a short cut only if the owner asks for it, and then only labelled as rolling out in
both the line and the card.

- **One role per block.** Finish a block before the next starts; never go back and forth between roles.
- **One sell line per block**, landing on its clause, framed for the buyer.
- **Callbacks make it one story.** Every setup in the top bun pays off in a patty. List them in the spec.
- **The framework stays in the builder notes**, marked "never on screen". A plain rhetorical turn is fine; a labelled
  "Why?" or "How?" beat is not.
- **Hand-offs ride on the words:** word play, a callback or a match cut carries each block into the next.
- **Never repeat the top bun inside a patty.** The problem was told once; the patty shows it solved.

## The voice of a line

The narrator is a 20-year sales professional: calm, assured, persuasive through quiet conviction, never hyped. §5
can set a different tone; it wins.

**A line is** a benefit or a concrete promise, in plain words, under ~20 words, said to the buyer ("you", "your
team", "your business"). A feature name alone is not a line: say what it gives the buyer, or cut it.

**The buyer sets how each block closes.** The claims stay the same in every cut; only the "you" changes.

| Cut for | Close each block on |
|---|---|
| Investors | the problem solved at scale |
| The owner of one business | "your business", "your team": time back, results seen, customers informed |
| A chain, enterprise or public body | every site in the system, and data they can decide on |

**Devices that land.** *Invented example (Brewline): never reuse its claims.*

| Device | Example |
|---|---|
| Word-play hand-off | "rush hour" → "No rush"; "closing time" → "close the books" |
| Callback | the paper tab that blows off the counter in the opening returns as a clean on-screen ticket |
| Rhetorical turn | "The question isn't whether cafés go digital. It's whether the till keeps up." |
| Sell line on a clause | "For your café: no ticket goes missing. Every order is right." |
| Contrast pair | "Less queue. More regulars." |
| Concrete promise | "Your whole menu, set up in `<time from §3>`." |
| Turn | "It doesn't just take the order. It tells the bar what's next." |
| Buyer close | "By closing time, the numbers are done. You just decide." |

**Owners reject:** hype or "larping" energy; features named but not explained; the top bun repeated in a patty;
naming a country or market the audience doesn't share (stay market-neutral unless §2 names it); absolute competitor
claims such as "no one else offers this" (contrast tools built for everyone with one built for the buyer instead).

## Claims in a script

The hub's claim rules and section ranking apply. On top of them, for scripts:

- **Shorter, never stronger.** A card or line may trim a §3 claim; it may never raise it.
- **Approved claims are used as written**, not queued as questions. Only a new claim goes to the owner.
- **A stat says what its source says.** It is never stretched into a motive or a cause, and never widened beyond its
  population: "UK independents" stays UK independents. For an audience in another market, ask the owner for a
  sourced local figure, or drop the stat.
- **Every stat carries a source line.** Mark the card (`` `<stat card>`¹ ``) and write
  `¹ <publisher>, <title>, <year>, <population>` on its own line under that layer's table. It is on-screen copy but
  exempt from the 7-word card limit; the check pairs every mark with its line.
- **Owner slots stay marked.** Write `[OWNER: contact line]` and leave it; never fill it with invented traction, a
  customer, a quote or a logo.
- **Mock-up details the product doesn't have** stay too small to read, or come out. Flag them for `tuff-marketing-film`.

## Pace and timing

- Brisk narration reads at about **2.5 words/s**; punchline rows (the reveal, the buyer close, the lock-up) use a
  calm read at about **2.0 words/s**. Once real takes exist, time from their measured lengths (`--clips`).
- **Row length** = voice clip + 0.15 s + at least 0.85 s of settle, rounded up to whole seconds: **at least 1 s of
  quiet after every line** before any transition. Without it, viewers feel lines "cut off". This is a gate.
- **The word budget is a guide, not a gate.** Plan about 1.9 narrated words per second of runtime for a long cut and
  about 1.5 for a short one (calm reveal, lock-up and silent end card). The check WARNs past +10 %.
- **One exception:** a montage row may run long. Give it one stage per sentence, each finishing before the next.
- **Over length?** Cut explanation. Never trim the settle and never speed the voice up.

## The spec and the check

The script lives in a spec file, one table line per row. *Invented example (Brewline): never reuse its claims.*

```
| **R6** 0:29-0:36 | "No rush: every order lands on the bar in the order it was taken." [14] | `In order. Every time.` | What moves on which word; callbacks; KEEP / NEW tags. |
```

Every line starting `| **R` is a row, so alternatives go in prose or a table without that prefix. Each cut has its
own key (`hero-en`, `owner-en`, `hero-ru`). The full layout, the counting rule, a worked example and every check
option are in **`references/spec-format.md`**. Get a PASS before any hand-off:

```bash
node <this skill>/scripts/check-spec.mjs spec.md --brand-pack brand-pack.md --total 0:58 --calm R4,R5,R9
```

`<this skill>` is wherever it is installed, for example `~/.claude/skills/tuff-marketing-script`. It fails on row
timing, word counts, voice + settle per row, card length, footnote marks without source lines (and the reverse),
§4 never-say phrases with simple inflections, and §1 locked lines that appear partial or paraphrased. It warns when
the word budget is exceeded.

## Written sales copy

Same voice, same claims, same contrast pairs. Every piece has four parts, in order: a **hook line** (a pain or a
contrast) → **one benefit** with one §3 proof → the **product name** with its §1 tagline → the §1 **call to action**.

## Transcreation

Write the other language's script here; build its film and subtitles with `tuff-marketing-languages`.

- **Keep the meaning, not the words.** Back-translate the §1 lines and check them against the source language. §9
  holds the glossary.
- **Expect runtime to grow.** On one production the film ran ≈ +9 % longer in Russian and ≈ +17 % in Arabic, while
  both used fewer words than English. Trim the wording, let rows grow and re-time; never speed the voice up.
- **Arabic and other languages whose words join** carry more speech per word, so words/s timing runs short. Time
  their rows from measured takes (`--clips`), and list joined forms in a per-language never-say file.
- **Write for the speech engine.** An acronym next to a similar sound gets swallowed (Russian «ИИ» before an и-word
  is heard as «и»); Arabic openings can come out colloquial and case endings need a native listen.
- **Playful feature names translate badly**; the §9 glossary fixes them and a native speaker approves.
  *Invented example (Brewline): a feature called "Menu Hack" can read as a crime.*
- **Check the beat order against the picture while you write.** When a row's two visual beats are cued by two
  words, and the target language puts those words in the opposite order, no amount of re-timing fixes it: the
  picture would have to run backwards. Catch it in transcreation, where rewording is still free, and prefer a
  rewording that puts the words back in the picture's order. Say which rows you could not reorder, and hand them
  to `tuff-marketing-languages` (that skill's `references/retiming.md` §7), which gives it its own beat order.
  *Invented example (Brewline): "tap the tab, then the total" against a language that names the total first.*
- **On-screen people's names fit the whole audience**, not one region, tribe or class within it.
- **Never imply language support the product lacks.** The end-card language list follows §9's status.
- **End with a native-reviewer list:** the tagline, the vision's verb, product names, anything rendered literally.

## Working with the owner

- Offer **one recommended version plus at most two named alternatives**. Never a survey.
- Drafts go in the marketing working folder (§11). Record owner feedback, dated, in the feedback log (§11) before
  applying it.
- When the owner says "lock it", carry it verbatim from then on and record it in §1 or §3.
- Reuse owner-locked narration takes; never regenerate them (`tuff-marketing-voice-music`).
- Before a meeting, a demo or a booth, write the talk track: **`references/talk-track.md`**.

## Common mistakes

| Mistake | Fix |
|---|---|
| Scripting before the audience and market are confirmed | Ask and wait, or use the hub's "written on assumptions" fallback |
| A supporting feature takes the reveal | The owner's headline product is the reveal |
| Feature order copied from the docs' table of contents | Owner's brief; else assumed user-journey order, marked |
| Chapter cards, a ring diagram, "Why us?" lines | Hand off with word play, callbacks, match cuts |
| A short cut that drops "why us" or the vision landing | Keep the bun |
| A rolling-out feature shown as live in a short cut | Only if the owner asks, labelled rolling out |
| Feature names with no benefit | Say what it gives the buyer, or cut it |
| Speeding up the voice to fit the length | Cut explanation; keep ≥ 1 s settle |
| A stat widened to the audience's market | Keep its population; get a sourced local figure or drop it |
| A number card with no source line | Footnote mark + `¹ <publisher>, <title>, <year>, <population>` |
| A §1 line "polished" or shortened | Use it whole and verbatim, or not at all |
| Timing Arabic rows by word count | Time from measured takes (`--clips`) |
| Reusing a Brewline example's claim | Examples are invented; real claims come from §3 |
