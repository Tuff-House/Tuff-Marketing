---
name: tuff-marketing-deck
description: Use when turning a promo or explainer film, product docs or a talk track into a .pptx sales or pitch deck, when making that deck in another language (Russian, Arabic or any right-to-left language), or when a deck's screenshots look cropped wrong or caught mid-animation, its speaker notes are thin, its Arabic headings show in a serif font in PowerPoint, or Keynote and PowerPoint render it differently.
---

# Tuff Marketing: sales deck

## Overview

A sales deck made after a film is the film's story told again for a room. It uses the film's approved lines,
the film's own product frames, and the brand pack's claims. **Core principle:** nothing on a slide is new.
Every line traces to the brand pack, the approved script or product docs marked built. Every slide has speaker
notes that sell the point and answer the follow-up questions a buyer will ask.

**REQUIRED BACKGROUND:** a pptx skill with pptxgenjs gotchas, a validator and a slide-text reader (the Anthropic
`pptx` skill). This skill adds the Tuff Marketing method on top of it. Read `tuff-marketing` first for the brand pack.

**If `references/` and `scripts/` are not beside this file,** your platform copied `SKILL.md` on its own. They are in the
Tuff Marketing repo checkout (`Tuff-House/Tuff-Marketing`), under `skills/tuff-marketing-deck/`; clone or pull it, and
run the scripts from there.

## Inputs (read before slide 1)

| Input | Why |
|---|---|
| Brand pack: locked lines, approved claims, never-say, palette, prices allowed, languages | The deck's words and limits |
| The approved film master and its script with row timings, for each language | Story spine, frames, approved wording |
| Product docs with build status | What may be called live, rolling out or planned |
| Talk track (`tuff-marketing-script` writes one) | Speaker notes and follow-up answers |
| Audience (owner, director, investor, ministry) | Which sections lead and which shrink |

Missing inputs: no row timings, use the frame-survey recipe under Visuals. No product docs, then every feature line is
`[check first]` in the notes and the hand-off names the gap. No talk track, write the notes from the script and docs. Each note says what to say, the safe answer to the
two or three likeliest follow-ups, and the never-say phrase that this slide tempts.

## Structure: follow the film's spine

Map script rows to slides in film order: problem, then why us, then who it serves, then sections per role or
benefit, then how it works, then getting started, then the close. One message per slide, and the title states it.
`references/slide-spine.md` has a proven 22-slide spine with a layout for each slide.

- Locked lines (vision, mission, tagline) go on their own statement slides, verbatim.
- Stats get a source line on the slide, copied from the brand pack.
- **No placeholder proof.** No approved numbers for a "results" slide means no results slide. A deck with
  `[client logo]` or `XX%` gets forwarded as is.
- Price appears only if brand pack §8 approves it. Name it in the hand-off either way.
- A "coming soon" item stays labelled as coming soon on the slide and in the notes.

## Visuals: the film's own frames, cropped to the product

Whole film frames carry the film's typography, cards and backdrop. On a slide they read as a video still,
not as the product. Crop each one to the product detail.

1. For each slide, pick the moment the UI has settled: late in the row (about 0.6 to 0.85 of its duration), not on a transition.
   No row timings? Tile thumbnails every 4 s (`ffmpeg -i film.mp4 -vf fps=1/4,scale=384:-1,tile=6x5 sheet%02d.png`),
   pick candidates, then tile 0.5 s strips around each (`-ss <t-1> -t 2 -vf fps=2,scale=480:-1,tile=4x1`) and take the settled one.
2. Write one spec per language. Each frame's `t` is a time in that language's film (the lengths differ), and the
   regions can be shared. Run `scripts/extract_frames.py spec-<lang>.json film-<lang>.mp4 frames/<lang>`. It takes the sharpest of five frames around
   each time, crops to a region and then to the detail inside it, frames the result with rounded corners and a soft
   shadow, and writes a contact sheet.
3. **Look at the contact sheet before building.** Typical misses: a card still flying in (pick a later time),
   a bar or label cut off (widen the region), a sidebar or backdrop left in (narrow the region), backdrop kept on one
   side only because the region runs past the card on that side (move the region inside the card). The sheet is small:
   zoom to 2× on crop edges. No ffprobe? `ffmpeg -i film.mp4 2>&1 | grep Duration` gives the length.
4. Each language takes frames from its own language's film, **if the product is live in that language** (brand pack
   §9 or the product docs). If it isn't, a translated screen shows a feature that does not exist. Use the source-language
   frames, or, only if the owner approves, the translated frames captioned as a preview ("coming soon"). See
   `tuff-marketing-languages` on product truth. For an RTL film, pass `--rtl` to mirror the regions, and mark the scenes
   the RTL film left in left-to-right order as `keep_ltr`.

## Build: one builder, strings per language

- pptxgenjs structured deck: theme first, one layout per slide frame with named placeholders, sections, scheme colours,
  `objectName` on every shape. Give every image `altText` from the strings file: pptxgenjs writes alt text only for
  images and media, and an image without it gets its file path as the description. Arial (or the brand pack's deck
  font, if it is metric-safe in Office).
- **All text lives in `strings/<lang>.json`**, notes and alt text included. The layout code holds no words. A new
  language is a new strings file, not a new builder.
- Translators keep the exact shape. Run `scripts/shape_check.py strings/en.json strings/ru.json strings/ar.json`:
  it fails on any shape drift, lists the strings that grew most, and lists language-only strings ("only here").
  Growth skips keys whose last part starts with `notes` or `alt`, so name them `notes`, `altHero`, not `heroAlt`.
- **Size by length, not shrink-to-fit.** Pick a smaller size when a string passes a length threshold
  (`fontSize: t.length > 48 ? 31 : 34`). Autofit renders differently in Keynote and PowerPoint.
- npm packages resolve from the script's folder, not the working folder. Load them with
  `createRequire(join(process.cwd(), 'noop.js'))`. The pptx skill's theme helper (`scripts/apply_theme.js` in that skill) needs `NODE_PATH=$PWD/node_modules`.

## Right-to-left decks (Arabic, Hebrew, Persian, Urdu)

| Rule | Why |
|---|---|
| Mirror every box: `x → slideWidth − x − w`, layout footers, logo and slide number included | Reading order runs right to left |
| `pres.rtlMode = true`, and `rtlMode: true` + `align: 'right'` on every text call **and on every run** of a run array | pptxgenjs reads `rtlMode` per run: a run array loses the call-level option |
| Run `scripts/postpass.mjs deck.pptx ar-SA` last, and keep its exit code | It sets `rtl="1"` where pptxgenjs cannot (layout text objects, speaker notes, run arrays you missed), adds a leading RLM because Keynote ignores `rtl="1"` and goes by the first strong character, fixes the theme's Times New Roman Arabic headings and the en-US tags, and fails on any Arabic paragraph still left-to-right |
| Never pass a run array to a layout text object | pptxgenjs prints `[object Object]` there. The post-pass check catches it |
| Step arrows point left | Flow follows reading order |
| `charSpacing: 0` (eyebrows too), no italics | Letter spacing breaks Arabic letter joining; Arabic has no true italic |
| Body text, row heads, labels and captions about 1.15×; titles unchanged | Arial's Arabic glyphs read small beside Latin |
| The builder wraps Latin and number runs inside Arabic text in isolates (U+2066 … U+2069), so the strings file stays free of invisible characters. Do it in one place only | `$49`, `1,200+` and footnote marks otherwise flip |
| Do not mirror logos, product screenshots or device frames | The RTL film's UI is already mirrored. Flipping again breaks it |

Russian and other long languages need no mirroring, but run the post-pass for the proofing tag (`ru-RU`). English needs it
only for a non-US tag (`en-GB`) and for its leak check.

**Keynote cannot verify RTL paragraph direction.** It ignores `rtl="1"`, so it both hides real defects and shows false ones.
The post-pass check is the gate for direction. Keynote is the gate for layout.

## QA: render, look, fix, re-render

1. Validate each deck with the pptx skill's `validate.py`.
2. `postpass.mjs` must end with `check OK`: no left-to-right Arabic paragraph, no `[object Object]` or `undefined` from the builder.
3. Read the text with `slide_text.py`: placeholders (`xxx`, `lorem`, `TODO`), never-say phrases on slides (notes may
   quote them inside "never say" warnings), a note on every slide.
4. Render every slide. Use LibreOffice, or on a Mac without it, `zsh scripts/render_keynote.sh deck.pptx prefix`,
   which writes a PDF, 110 dpi pages and 3×3 review grids.
5. Look at every slide in every language: overflow, wrapped stats, text over images, mirrored order, joined Arabic letters.
   Fix, then re-render only what changed.
6. Keynote is not PowerPoint. The post-pass covers the known gaps. When possible, open the final deck in PowerPoint once,
   and say in the hand-off whether that happened.

## Delivery

- Versioned names (`<brand>-sales-deck-<lang>-v1.pptx`), with a PDF beside each, in an output folder.
  Never overwrite a delivered deck.
- Open the PDF for the owner (`open deck.pdf`). Open the .pptx too only where PowerPoint is installed: without it,
  macOS hands the .pptx to Keynote, which converts it and leaves a document open. Then send the `tuff-marketing` hand-off message. Name the judgment calls: audience,
  price shown, any claim worded differently from the film, and the items a native speaker should check.
- Commit the builder, the strings and the frame spec, not the decks.

## Quick reference

| Step | Tool or rule |
|---|---|
| Frames | `extract_frames.py` (sharpest frame, crop to detail, framed PNG, contact sheet) |
| Strings | `strings/<lang>.json`, then `shape_check.py` |
| Build | pptxgenjs structured deck, then the theme helper, then `postpass.mjs <deck> <lang-tag>` |
| Check | `validate.py`, `slide_text.py`, `render_keynote.sh` or LibreOffice, look at every slide |
| Ship | `-vN` names, PDF beside, open, hand-off with judgment calls |

## Common mistakes

| Mistake | Fix |
|---|---|
| Re-architecting the story for the deck | Follow the film's spine. The owner already approved it |
| Whole film frames in device mockups | Crop to the product detail and check the contact sheet |
| Notes copied from the narration | Notes sell the point and answer follow-ups. Narration is for the film |
| Placeholder numbers or logos on a proof slide | Drop the slide, or ask the owner for approved proof |
| Translating only the strings file's slide text | Notes and alt text get translated too |
| Arabic deck checked only in Keynote | Run the post-pass and keep its exit code. Keynote hides left-to-right Arabic paragraphs and serif headings |
| `rtlMode` set on the text call but the text is a run array | Set it on every run, and let the post-pass check catch the rest |
| Using the source-language crop regions on an RTL film | Pass `--rtl`, and mark the left-to-right scenes `keep_ltr` |
| Overwriting `deck-v1.pptx` after a fix | Write `-v2` |
