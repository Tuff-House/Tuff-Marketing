# Vertical social cutdowns from a 16:9 film

Part of `tuff-marketing-film`. A finished 16:9 narrated film, cut down to 9:16 (and 1:1 or 4:5) with burned-in
captions for a muted feed. The film is the source of truth: the cutdown re-lays-out its scenes, it does not
re-write them. Platform sizes, durations and caption limits are not in this file: read them from a
platform-specs reference and **verify them against the platform's current help pages** before delivery, because
they change. Nothing here is published: a cutdown is a draft for the owner (`tuff-marketing` shared rules).

## 1. Re-layout, never a blind crop

A centre crop of 16:9 to 9:16 at full height keeps 81/256 of the width — about 32 % — and throws away **about
68 %** of it (1920×1080 → 608×1080). In a product film that is where the UI, the headline and the logo live, so
the crop delivers a cut with a sliver of a screen and a clipped word in it.

Pick per film, in this order:

| Approach | When | Cost |
|---|---|---|
| **Re-render from the project** at 1080×1920 with per-aspect layout constants (`LAYOUT[aspect]`: type scale, safe insets, stack instead of side-by-side, one device instead of two) | the project still builds, and the cut matters (a product demo, an ad) | a render per aspect, and a QA pass per aspect |
| **Re-frame per shot** from the master: one crop rect per shot, chosen on a still, with a slow pan only where the action crosses the frame | no project, or a teaser from an archived film | a shot list with a rect per shot, checked on stills |
| **Branded vertical frame** around the pillarboxed 16:9, with the caption and a headline in the space above and below | a trailer or announcement, never a demo of on-screen UI | cheapest; reads as a repost |

- **Aspect lives in a constant, not in a new scene.** One scene tree, per-aspect layout values, exactly as a
  language version uses per-language constants. Then a fix in the scene reaches every aspect.
- Re-render **every** aspect after any shared change, and pixel-diff the 16:9 master against its approved
  version: the vertical layout work is the thing most likely to move it.
- 1:1 and 4:5 are the 9:16 layout with less vertical room, not the 16:9 layout with bars. Build 9:16 first.

## 2. Safe areas

Platform UI (caption text, action buttons, the profile row, the progress bar) covers the edges of a vertical
video, and it differs by app, device and version. Keep every word, logo and call to action inside conservative
working margins — on 1080×1920, roughly 250 px at the top, 420–500 px at the bottom, 60 px at the sides and
about 150 px more on the right where the action buttons sit. Take the current numbers per placement from the
platform-specs reference, and treat them as approximations.

Check it, don't assume it: overlay the guide on real frames during QA.

```sh
# a safe-zone guide over one frame (top 250, bottom 470, right 150)
ffmpeg -i frame.png -vf "drawbox=0:0:iw:250:red@0.3:t=fill,drawbox=0:ih-470:iw:470:red@0.3:t=fill,\
drawbox=iw-150:0:150:ih:red@0.2:t=fill" out-dev/safe-check.png
```

The film's own captions and lower thirds move **up**, above the platform's bottom band; a caption that sits in
the film's usual place is covered by the app's own text in the feed.

## 3. The cut: hook, beats, length, end card

- **The hook is the first 1–2 seconds,** and it is a picture plus a caption, not a logo. The viewer is
  scrolling: a slow fade-in, a logo sting or a line of narration that pays off at second six is a scroll-past.
  Open on the problem or the result.
- **Cut whole beats, never a trimmed film.** Take complete rows from the rows file — one problem beat, one or
  two feature beats, the end card — and keep each one's read minimum and its settle. A 90-second film stopped
  at 30 seconds ends mid-sentence.
- **Name the brand in the first 3 seconds** (spoken, on a card, or both), because most of the audience sees no
  more than that.
- **Length:** the shortest cut that carries one complete idea. One feature, one proof, one call to action.
  Platform ceilings are in the specs reference; they are limits, not targets.
- **End card:** the call to action from brand pack §1, held long enough to read (the read minimum), inside the
  safe area, with no claim the film did not make. No "link in bio" unless the owner says the link exists.
- **Audio:** master the cutdown on its own (`master.py`), to the same target and ceiling as the film. Never
  re-encode the film's audio a second time just to shorten it — cut from the unmastered mix and master after.

## 4. Burned-in captions

Muted autoplay is the normal case, so a social cut carries its words on screen.

- **Build the cues from this cut's own audio**, not from the film's subtitle file with the times shifted: the
  cut's clip placements are new. Then check them against the mix (`vo_sync.py`).
- Cue text is the `show` text (`tuff-marketing-languages`, that skill's `references/subtitles.md`), never a TTS
  respelling.
- **One or two lines, split at clause boundaries,** at a reading speed a native reviewer accepts. In a vertical
  frame a caption line is shorter than in 16:9: measure the line in the real face at the real size.
- **Place each cue where the film's own text is not.** Score the candidate placements against the frame
  (bottom-centre as home, then top-centre or a corner) rather than fixing one position for the whole cut, and
  never caption words the film already shows on screen as a card: a second copy of the same words is clutter.
- **Render captions inside the film** when the film is Remotion: same fonts, same bidi handling, same renderer.
  Burning with ffmpeg and libass afterwards is the fallback, and it has its own traps (WOFF2 fonts, the family
  name libass sees, RTL encoding): they are listed in that same `subtitles.md`.
- Ship the sidecar `.srt`/`.vtt` **as well**, for the platforms that take one.
- **Review the captions as frames,** at the size they will be watched: a sheet of about ten captioned stills
  from different scenes, each read at full size, plus every scene with the most text.

## 5. QA before the hand-off

| Check | Pass |
|---|---|
| Dimensions, fps, codec, pixel format, audio rate per placement | matches the specs reference, and plays on a phone |
| Safe-zone overlay on a frame from every scene | no word, logo or CTA under the platform bands |
| Captions | every cue inside the safe area, readable at phone size, never over the film's own text |
| Legibility at feed size | view the cut at about a third of its height: the type is still readable |
| First and last frame | the first frame works as a cover; the last holds the CTA |
| `check_render.py` on the cut | duration, loudness, black, freeze and flash gates as for any master |
| Duration and file size | within the placement's limits |
| Cover / thumbnail | exported where the placement needs one |

Deliver one folder per placement with a manifest: file name, the specs it was built to, the source it was cut
from, the spec source and the date it was checked, and the label **draft, not published**.
