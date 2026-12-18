# Subtitles for a language version

Part of `tuff-marketing-languages`. Every master ships with `.srt` and `.vtt`, and a captioned cut for muted autoplay
when the owner wants one.

## Timing and text

- Build cues from **this language's own clip placements** in this language's master, never from the source
  timings. Then check the cues against the master's mix with the film skill's VO-sync check.
- Cue text is the `show` text, never the TTS `say` respelling.
- Split at clause boundaries. Keep about 42 characters per line and two lines per cue for Latin and Cyrillic, and
  set Arabic-script limits after measuring in the subtitle font. Keep a reading speed the native reviewer accepts.
- Never break a line inside a bidi-isolated run (a name with a year, a price).
- Don't caption words the film already shows on screen as a caption (a karaoke line, a typed quote). A second copy
  of the same words clutters the frame.

## Right-to-left in sidecar files

- Write Arabic in logical order; players apply bidi. Wrap Latin and digit runs in U+2066 … U+2069 as in the film.
- A line that starts with a Latin word or a digit can take the wrong base direction in some players. A leading
  U+200F (RLM) per line fixes it.

## Captioned cut

When the film is Remotion, render captions in the film itself (same fonts, same RTL handling). For a separate burn
with ffmpeg and libass:

| Trap | Fix |
|---|---|
| libass builds without brotli can't open WOFF2 ("Error opening memory font") | Ship static TTF/OTF files and pass `fontsdir` |
| The style's `Fontname` must match the family name libass sees (the legacy name, ID 1); a weight given as Bold silently falls back to a default face | Use the static instance's legacy family, e.g. `Brand Sans SemiBold` with `Bold 0`; check `-v verbose` for the `fontselect` lines |
| Arabic lines render left-to-right | `Encoding: -1` in the style plus a leading U+200F on each line |
| The Arabic face has no Latin glyphs | Switch font for Latin runs with an inline `{\fn...}` tag |
| Test lines written with zsh `echo` turn `\a` in tags (`{\an3}`) into a BEL byte, so the tag breaks silently | Write test ASS from code or with `printf '%s'` |

Look at the burned cut at full size in the scenes with the most text, and in one RTL line that holds a Latin run.
