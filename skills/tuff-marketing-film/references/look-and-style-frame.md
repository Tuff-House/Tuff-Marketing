# The look: from brand pack to style frame to proof

Part of `tuff-marketing-film`. Read this before you start a new film look, restyle a film, or build a scene in
an existing look.

The brand pack's §6 (visual identity) decides the colours, fonts, logo and motion notes. This file is the
method that turns them into a film look the owner has approved **before** the full build.

## 1. The three gates

| Gate | What it is | The owner approves |
|---|---|---|
| **Style frame** | One 1920×1080 still: the backdrop, a headline at final size, one product UI moment at reading size, the accent where it belongs, the logo | colour, type, density, UI quality |
| **15-second proof** | True pace at full fps: a real narration clip (or the approved temp), two transitions from the kit, one camera move, one UI interaction, one headline swap | motion, pace, smoothness |
| **Locked look** | The tokens file, easing, transition kit, type reveal and hold rules, written into the project's locked decisions | nothing new: it records the approval |

- **When to start:** the style frame may begin once the audience (brand pack §2) and the visual identity (§6)
  are set, before the script is approved. Use a locked line (§1) or an approved claim (§3) as its headline,
  never a line of your own. The full build waits for the approved script and takes.
- **A new look needs both the style frame and the proof.** A new scene in an existing look needs only a
  true-pace proof of the rows it changes.
- Judge the proof as video, with move sheets (`scripts/sheet.py move`), never only from stills.
- A cut is never "just an animatic". The owner judges the pixels on screen. Low-res or placeholder UI in a
  proof gets the whole direction rejected.

## 2. Visual language rules (fill each one from the brand pack)

**Backdrop.** One film-long backdrop, optionally with a slow drift (a pastel gradient, paper grain or soft
light). The drift is a look choice, not a QA device: if the freeze gate can see it, it hides scenes that
really are stuck, and if it can't, it changes nothing. The freeze gate judges the content.

**Colour carries meaning.** Keep the frame neutral. The accent appears only where the thing it stands for
is: the AI, the brand moment, the one number that matters. Use at most three accent hues. Never put colour
on letters one by one.

**Type.**
- One film family, from the brand pack, vendored locally.
- Reveal word by word: fade, 8 px blur and 14 px rise, 14 frames per word with a 4-frame stagger.
- Headlines enter and leave with slide-blur. Type has settled before anyone must read it.
- A caret glides and never jumps. No stepped typewriter text.
- Sizes at final framing: body text at least 24 px on a push-in; locked lines (mission, vision) at least
  64 px; any legal line at least 14 px.
- At most seven words per card.

**Product UI.**
- Rebuild it as crisp vector components from the real product UI, with the real strings and demo data, or
  capture it at 2–3× scale. Never use 1× screenshots, photos of screens, grey placeholder bars or crops that
  don't line up.
- A 2D device matches its 3D twin: frame, bezel, side buttons, corner radius.
- Honesty labels (a demo-data notice on UI, a sample-data chip, a note that a sequence is shortened) come from
  the brand pack's §6. Put each on every frame it covers, in the exact wording given there.

**Pace.**
- Every card stays readable for at least its **read minimum** (`timing-model.md` §5; at least 3 s). Every
  explanation finishes, with at least 1 s of settle after the voice before any transition.
- Number cards carry their source line on screen (tuff-marketing rule).

**Story structure stays invisible.** No chapter cards, act names, "01 ·" labels or "Why? / How?" stops. The
script's framework is the builder's map only. Beats hand off through a word play, a callback or a match cut;
the script writes the words, and the film makes the visual match.

## 3. Emulate, never copy

Free to emulate: pacing, easing, layout proportions, floating frameless UI, a drifting backdrop, glow as a
signal in the brand's own colours, kinetic type patterns, morphs, legal lines.

Never copy another company's logo, colour set, signature icon, font (or a lookalike), UI, footage, music,
sound effects, sonic logo or campaign lines. When a reference film is in the brief, write down what is being
emulated (for example "the pace of its feature runs") and what is off-limits.

## 4. The still-review loop (after every scene change)

1. For each row you touched, render the **middle frame**, the **last frame** and the **next row's first
   frame** (`npx remotion still <entry> <Comp> out-dev/<row>-mid.png --frame=<n>`, with frame numbers from
   the rows file).
2. **Open every PNG and look at it.** "It compiles" is not done.
3. Check that:
   - the font is right, not a fallback;
   - the copy equals the script's cards;
   - nothing is clipped or overflowing;
   - the labels are present;
   - number cards have their source lines;
   - the accent appears only where it belongs;
   - no callout covers its target;
   - the hand-off pair matches in pose, scale and colour.
4. Fix it, render the same stills and look again.
5. After a shared component changes, check one still per touched row in **every language that already has
   data**.

**Stills miss motion problems, and a single still can draw an overlay video wrong at random.** Use stills for
layout and video for motion and plates.

## 5. Example (invented brand)

*Everything in this example is invented, including the brand, its pack, its tagline and its screens. Never
reuse any of it as a fact.* Brewline is a fictional café till app, the same one used in `tuff-marketing-script`'s
worked example.

- **Its invented brand pack §6:** warm paper, espresso ink, one amber accent kept for the brand moment, and a
  rounded grotesque.
- **Style frame:** an invented order ticket screen floats on the paper backdrop at reading scale. The invented
  §1 tagline "The till that knows your café." sits beside it in the brand font, at final size. Amber appears
  only on the logo.
- **15 s proof:** the tagline rises in word by word, a zoom goes into the tablet, a tap on a ticket opens its
  detail with a zoom-through, and a whip goes to a second screen. Each beat lands on its spoken word, and the
  voice gets a 1 s settle before the whip.
