# Right-to-left versions (Arabic, Hebrew, Persian, Urdu)

Part of `tuff-marketing-languages`. How to mirror a film built left-to-right, what must not mirror, and the defect
patterns that repeat wherever a component is reused.

## 1. Pick one mechanism

| Mechanism | How | Fits when |
|---|---|---|
| Native direction | `dir="rtl"` at the root, logical properties (`margin-inline-start`, `inset-inline-start`), and a direction sign multiplied into every x animation | The film was written with logical properties and few absolute x positions |
| Global mirror, flip back | The whole composition gets `scaleX(-1)` once. A per-frame pass flips back, about their own centres, every text block, every non-directional icon, every picture and video, and every element marked "keep" | An existing film written left-to-right with absolute positions and x animations: no per-scene code at all |

Do not mix them. A `dir="rtl"` container inside a mirrored tree mirrors twice: flex rows end up back in source
order. With the global mirror, the only allowed per-element code is for things positioned *inside* a flipped-back
text block, which the global flip can't place: a caret at the end of typed text, a tag pinned beside a device, the
direction of a row of words. Branch on the language there (`rtl ? {right: x} : {left: x}`) and check each one on a
still.

## 2. What mirrors and what never does

| Mirrors (follows reading direction) | Never mirrors |
|---|---|
| Layout order, slides, whips, progress fills, camera drift | Text (it is flipped back and set `direction: rtl`) |
| Next/back arrows, chevrons, send, reply, undo/redo, backspace | Play/pause and media controls, ticks, clocks, checkmarks |
| Step arrows in a flow | Logos, brand-name reveals in Latin, and their caret |
| Lists, indents, sidebars | Photos, video, device hardware, phone status bars, number pads |
| | Product screens shown as pictures, such as source-language screens while the language is not live (flipped back, never shown mirrored) |
| | Charts with lettering or axes, maps, code, music notation |

## 3. Decide per scene, and write it down

Some scenes stay left-to-right in the RTL film: a 3D stage whose plates are rendered once, a chart, a logo build.
Decide each scene and keep the record in the project:

| Scene | Mirrored or kept LTR | Why | Reuse note |
|---|---|---|---|
| S02 product reveal | mirrored | UI follows reading order | crops mirrored |
| S07 3D stage | kept LTR | plates rendered unmirrored with localized screens | crops as source |

Frames reused from the RTL film (deck slides, thumbnails, social cuts) need their crop regions mirrored,
`x' = W − x − w`, except in scenes kept LTR. `tuff-marketing-deck` takes the same list (`keep_ltr`).

## 4. Defect patterns to check first

Automated QA passes all of these; the owner sees them as "misalignments, text and stuff missing". Each one repeats
everywhere the same component is used, so fix the component and re-check every use.

| Pattern | What the viewer sees | Fix |
|---|---|---|
| A gradient `background-clip: text` on a wrapper around per-word spans | The words vanish once each word span is flipped back; only the caret shows | Put the gradient on each word span |
| A caret that is an absolute child of a text span (`left: calc(100% + 6px)`) | The caret sits on the wrong side, because the span flips about its centre | Position it from the line's end in reading direction |
| An `<svg>` with no icon marker and no `<text>` (a mouse pointer, a hand) | It stays mirrored: the pointer points the wrong way | Mark it "keep" |
| Labels placed with `margin-left` inside an RTL text column | They inherit `text-align: right` and pile up at one edge | Position from the logical start, or keep the label group LTR |
| Fixed-width chips, pills and header rows sized for the source | Overflow, squashed words, clipped endings | Per-language width constants; measure in the real font |
| Latin + digit runs ("ISO 9001", "A-12", "+4.3 %", "2024 (2025)") inside RTL text | Reversed or split runs, brackets on the wrong side | Wrap the whole run, brackets included, in U+2066 … U+2069 |
| Brand-name reveal typed by a caret | Mirrored name, caret typing backwards | Keep the reveal LTR |
| 3D screens rendered before the last string edit | Old-language tab labels on a phone in a close glide | Re-export screens, then re-render plates |

`strings-check.mjs` lists Latin and digit-and-symbol runs that sit outside an isolate in the strings table. It
can't judge runs built in code, and it can flag a deliberate placement, such as a footnote mark before a Latin name.
Confirm the glyph order on the rendered frame.

## 5. Arabic-script typography

- **Letter-spacing 0** everywhere, eyebrows and all-caps styles included: tracking breaks letter joining.
- **No italics** (Arabic has no true italic; synthetic slant looks broken) and no `text-transform`.
- Give line height more room than Latin (descenders and marks), and expect a size bump of about 1.1–1.2× for the
  same reading weight.
- **Measure widths in the film's actual fonts**, not by character count: a draft render (or a pseudo-locale render,
  `strings-check.mjs --pseudo`) swept with `frame-pairs.mjs` shows every overflow in place.
- **Font coverage first.** Check that the brand's film font has the target script: its subsets (a web-font page
  lists them), or `fc-query --format '%{lang}\n' <font file> | tr '|' '\n' | grep -x ar` (prints `ar` when
  covered; use `ru`, `he`, `fa` for other scripts). Many brand faces have no Arabic. If it lacks the script,
  the replacement face is an owner question: log it in `owner-questions.md` with the face the draft uses.
- Fonts: register the chosen Arabic (or Cyrillic) face under the existing family names with `unicode-range`, so
  components need no change. A glyph missing from a subset (a hyphen, a bracket, a digit) falls back to a different face
  mid-line: register a Latin file for just that code point.
- Digits: Western or Arabic-Indic is a brand decision. Record it in brand pack §9 and keep it the same in the film,
  the subtitles and the deck.

## 6. 3D plates and stills

- Plates that stay unmirrored get screens exported from the RTL build's UI, already in RTL layout.
- Order: last string edit, then screen export, then plate render, then film render.
- A single still can drop a video layer (a plate) that the full render draws. Judge plate presence on a rendered
  segment, not on one still.
- Render-time language switches: set the language for both the bundle and every still or render made from it.
