# 3D plates (Blender): the contract

Part of `tuff-marketing-film`. Read this before you add, change, re-time or re-render a 3D shot.

A 3D plate is a short Blender render with a transparent background, laid into the Remotion film like any other
layer. Use one when a moment needs real depth, such as a device ecosystem around a central element, that 2D
cannot sell. Otherwise stay in 2D: a plate adds a render step, a regeneration step and a QA window.

**This skill ships no plate script.** You write it for the project (for example `tools/blender/plate.py`), and
it must meet the contract below. Tell the owner the plate is new code when you hand it off.

## 1. Contract

**Command:** `blender -b -P tools/blender/plate.py -- --mode <shot> --rows src/script/rows.<cut>.json
--screens <dir> --out <dir> [--frames 0,300,600] [--scale 50] [--samples 24] [--track-only]`

| Flag | Meaning | Rule |
|---|---|---|
| `--mode <shot>` | which shot to stage | **exit non-zero on an unknown mode.** A mode that falls through to a default silently renders an old plate |
| `--rows` | this cut's rows file | timing comes only from here (plus a shot-offsets JSON beside the script), the same files the film reads |
| `--screens <dir>` | device screen textures | PNGs exported from the film's own UI at 3×, one per device, named by device (`phone-student.png`); once per language, after the last copy edit |
| `--out <dir>` | frames and track | writes `f0000.png …` (RGBA 1920×1080) and `track.json` |
| `--frames`, `--scale`, `--samples` | cheap iteration | only these frames, at this percentage, at these samples |
| `--track-only` | no render | writes `track.json` only |

**Behaviour:**
- **Everything is a function of the frame.** No keyframes: each frame's camera, device poses and glow are
  computed from the rows file, so a re-time is a re-render, never a re-key.
- **Devices are modelled procedurally:** a rounded slab, a bezel, side buttons, a hinge. Generic devices carry
  no third-party trademark, and the 2D twin can match them exactly.

**`track.json`** gives per-frame 2D anchors in output pixels, projected with `world_to_camera_view`:

```json
{"fps": 60, "frames": 480, "width": 1920, "height": 1080, "plateStartSec": 198.5,
 "rects":  {"phone-student": [[x, y, w, h], ...], "core": [[x, y, w, h], ...]},
 "points": {"label-students": [[x, y], ...]}}
```

Each list holds one entry per frame. `plateStartSec` is the film second of frame 0. The film uses `points` to
pin crisp 2D labels to moving 3D devices, and the last entry of a `rects` list to hand over to a 2D device on
the matching frame.

## 2. Look

| Setting | Value |
|---|---|
| Engine | Eevee (Blender 4.2 or later): 64 render samples, ambient occlusion, ray-traced reflections |
| Motion blur | on, shutter 0.5 (180°), 3 steps |
| Background | transparent film |
| Frame | 1920×1080 at the film's own rate (60 fps) |
| Layout | larger devices at the back, phones in front; the centre element in clear space; soft floor arcs from it to each device; a device named in the narration grows to about 45% of the frame width |

Colours, materials and lighting come from the brand pack's §6, so the plate sits in the film's palette rather
than in a stock 3D look.

**Shared elements bridge 2D and 3D.** A 2D logo tile lands where the plate's centre element appears and
becomes it. The plate's last glide lands exactly on the 2D device's pose (its final `rects` entry), and the
film cuts to the 2D device there.

## 3. Run, encode, use

- Iterate with `--frames`, `--scale 50` and `--samples 24`. Check `track.json` (frame count, final rectangle)
  **right after the start**, not after an hour.
- Run one Blender job at a time on the machine, and never beside a full film render unless memory pressure is
  normal.

```sh
ffmpeg -n -framerate 60 -i <out>/f%04d.png -c:v prores_ks -profile:v 4444 -pix_fmt yuva444p10le \
  -qscale:v 9 -vendor apl0 public/plates/<shot>-<cut>.mov
```

- In the film: `<OffthreadVideo src={staticFile(plate)} transparent muted />`, placed by the same layer system
  as any scene.
- Plates are large and regenerable, so keep them out of git. List each one in the README's media table with
  its exact commands (`render-and-master.md` §4).

## 4. QA

- **Judge plates on rendered video only.** A single `remotion still` can leave out an overlay video at random,
  with the same bundle and flags. Re-render a suspicious still two or three times before you blame the code.
- On every master, scan each plate window:
  `python3 scripts/layer_drops.py <master> <from> <to> <label>`. Here `<from>` is the first frame with the plate
  fully in and `<to>` the last, both read off a move sheet. Interior drops fail; edge frames are hints.
- Check the 2D-to-3D hand-over frames on a move sheet: one element, no double, no jump in scale.
