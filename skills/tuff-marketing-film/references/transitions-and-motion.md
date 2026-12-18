# Transitions and motion

Part of `tuff-marketing-film`. Read this before you add a transition, a camera move, a device move or a
motion-blur effect.

**Morph, don't cut.** Short moves, long holds. Every move eases at both ends, and none is shorter than
about 30 frames at 60 fps, except a carry cut.

## 1. Between rows: a fixed kit

Each row is a layer with `inAt`, `outAt`, `inKind` and `outKind`. These are the kinds and their lengths:

| Kind | Length | What it does | Use |
|---|---|---|---|
| `whip` | 0.55 s (33 f) | One pan: the old scene leaves left as the new one arrives from the right on the same curve (0.7 × frame width). A horizontal streak blur follows the speed | runs of features, alternating with zooms |
| `zoom` | 0.6 s (36 f) | In: scale 0.9 → 1 with fade and 10 px blur. Out: scale 1 → 1.12, same fade and blur | into or out of a device or screen |
| `rise` | 0.6 s (36 f) | 40 px rise with fade and 8 px blur | a new card or block |
| `fade` | 0.5 s (30 f) | fade with 6 px blur | a quiet change of subject |
| `cut` | 0 | none | **carry only**: the incoming scene draws the outgoing element on the same frame |

- **Use the kit's lengths. Never set a new duration for one row.** A custom length breaks the rhythm, and
  nobody can tell later which rows are off-kit.
- **Carry cuts:** both scenes import the shared element's pose (position, scale, colour) from one constant,
  so the cut can't be seen. Never use a hard cut between unrelated content.
- In a run of features, alternate whips and zooms so the film doesn't feel like a slideshow.
- In Remotion, don't use `TransitionSeries` across rows: it overlaps sequences and shortens the timeline.
  Inside one row it is fine if its pieces add up to the row's frames.

## 2. Inside a scene

| Move | Length at 60 fps | Use |
|---|---|---|
| Shape morph | 27–30 f | a shared element becomes the next one (a button becomes the page it opens) |
| Mask wipe / zoom-through | 30–39 f | the next page opens out of the tapped element (`clip-path: inset(...)` shrinking to 0) |
| Slide-blur | 18–24 f | swapping one headline for another; never a plain fade |
| Highlight sweep | — | behind one key word, at most twice a minute |
| Tap | 0.45 s | press to scale 0.96 and back, with a ripple ring |
| Pointer glide | 0.6 s | arrives at its target 0.7 s before the click |

- Cards stagger in. Devices on screen float in one shared rhythm, not each on its own.
- Light-to-dark changes ramp over at least 8 frames. Keep the content's hard cut and ramp only the
  backdrop's brightness, which keeps the flash gate (QA) passing.

## 3. Easing tokens

Define them once and import them everywhere.

| Token | Bezier | Use |
|---|---|---|
| EMPH | (0.2, 0, 0, 1) | camera, morphs, zooms: fast out, long soft landing |
| DECEL | (0.05, 0.7, 0.1, 1) | enters |
| ACCEL | (0.3, 0, 0.8, 0.15) | exits |
| GENTLE | (0.4, 0, 0.2, 1) | calm moves, taps |
| GLIDE | (0.45, 0, 0.15, 1) | device glides, the virtual camera |
| PAN | (0.42, 0, 0.08, 1) | whips: soft start, long landing, one curve for both scenes |
| SOFT | (0.3, 0.3, 0.1, 1) | touch ripples |

## 4. Camera

- One virtual camera over a large world canvas. A shot is a pose `{x, y, zoom}` that the camera glides to
  from `at`, over `dur`.
- **Zoom in log space**, so a push feels even. **Weight the pan by how far the zoom has travelled**, so the
  target stays put on screen during a push.
- **Never move while the viewer reads.** Moves sit between holds, never under a callout.
- Every shot lands sharp and stays sharp for at least 10 frames.

## 5. Motion blur

- **Only on moves.** A hold renders once, sharp.
- Use a 180° shutter: render N sub-frame samples across half a frame and **stack them opaque at opacity
  1, 1/2, 1/3, ...** (a running average). The children must paint an opaque frame.
- **The sample count follows the speed:** about one sample per 1.5 px of travel, capped at around 14. Then
  the blur eases in and out with the move. A fixed count pops where it switches on.
- Don't build the average with additive blending at 1/n. It posterises soft gradients, glows and shadows.
- For an element flying across the frame, add no blur below 40 px per frame, then blur in proportion to the
  speed, capped at about 7 px.

## 6. Determinism (Remotion)

- Derive all motion from the current frame with `interpolate` or `spring`. CSS transitions and animations,
  timers and `Math.random()` don't render frame-exact. Use `random(seed)`.
- Play video slots with `<OffthreadVideo>` from constant-frame-rate files, and premount their sequences.
  Play alpha plates with `<OffthreadVideo transparent muted>`.
- **Smooth any audio-driven value.** A glow or a meter driven by the raw voice envelope pops at every speech
  onset. Use about a 130 ms rise and a 420 ms fall.
- Vendor fonts into the project before the full build. A font fetched over the network at render time fails
  the render on a network blip.
