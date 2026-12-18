#!/usr/bin/env python3
"""Pull product frames from a promo film for a sales deck: extract, crop to the product detail, frame, contact sheet.

usage: python3 extract_frames.py spec.json film.mp4 outdir [--rtl]

spec.json:
{
  "pad": 28,                       # px kept around the detected detail
  "frames": [
    {"key": "dashboard", "t": 83.4, "region": [0.0, 0.2, 1.0, 1.0]},
    {"key": "stage3d",   "t": 151.0, "region": [0.0, 0.38, 1.0, 1.0], "keep_ltr": true}
  ]
}
- t: seconds in THIS film (language films run at different lengths; time each language separately).
- region: fractions (x0, y0, x1, y1) of the frame that hold the product UI; the crop then tightens to the detail.
- --rtl mirrors every region left-right (an RTL film mirrors its layout) except frames marked keep_ltr
  (scenes the RTL film leaves left-to-right, such as a 3D stage).
Picks the sharpest of 5 frames around t (t ± 0.2 s), so a frame caught mid-animation or mid-blur loses.
Writes outdir/raw, outdir/crop, outdir/framed (rounded corners + soft shadow, transparent PNG) and contact-sheet.png.
Needs ffmpeg on PATH and Pillow.
"""
import json, os, shutil, subprocess, sys, tempfile
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageStat

def grab(video, t, out):
    subprocess.run([FFMPEG, '-v', 'error', '-y', '-ss', f'{max(t, 0):.3f}', '-i', video, '-frames:v', '1', out], check=True)

def sharpness(path):
    g = Image.open(path).convert('L')
    return ImageStat.Stat(g.filter(ImageFilter.FIND_EDGES)).var[0]

def sharpest(video, t, out):
    with tempfile.TemporaryDirectory() as d:
        cands = []
        for i, dt in enumerate((-0.2, -0.1, 0.0, 0.1, 0.2)):
            p = os.path.join(d, f'{i}.png'); grab(video, t + dt, p); cands.append((sharpness(p), p))
        shutil.copy(max(cands)[1], out)

def crop_to_detail(im, region, pad):
    W, H = im.size; x0, y0, x1, y1 = region
    reg = im.crop((int(x0 * W), int(y0 * H), int(x1 * W), int(y1 * H)))
    g = reg.convert('L')   # detail = where the frame differs from its own blur (text, edges, UI), not flat backdrop
    diff = ImageChops.difference(g, g.filter(ImageFilter.GaussianBlur(30))).point(lambda v: 255 if v > 14 else 0)
    bb = diff.getbbox() or (0, 0, *reg.size)
    bb = (max(0, bb[0] - pad), max(0, bb[1] - pad), min(reg.size[0], bb[2] + pad), min(reg.size[1], bb[3] + pad))
    return reg.crop(bb).convert('RGBA')

def frame(img):
    w, h = img.size; rad = max(18, int(min(w, h) * 0.035)); unit = int(max(w, h) * 0.05)
    drop, blur = int(unit * 0.35), unit * 0.45
    pad = int(drop + 3 * blur) + 2   # the canvas must hold the whole blurred shadow, or it ends in a hard edge
    m = Image.new('L', (w, h), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, w - 1, h - 1), rad, fill=255); img.putalpha(m)
    W, H = w + 2 * pad, h + 2 * pad
    sm = Image.new('L', (W, H), 0); ImageDraw.Draw(sm).rounded_rectangle((pad, pad + drop, pad + w, pad + h + drop), rad, fill=70)
    out = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    shadow = Image.new('RGBA', (W, H), (0, 0, 0, 0)); shadow.putalpha(sm.filter(ImageFilter.GaussianBlur(blur)))
    out.alpha_composite(shadow); out.alpha_composite(img, (pad, pad)); return out

def contact_sheet(paths, out, cell=480):
    cols = 4; rows = (len(paths) + cols - 1) // cols
    S = Image.new('RGB', (cols * (cell + 10) + 10, rows * (cell + 40) + 10), (60, 60, 60)); d = ImageDraw.Draw(S)
    for i, p in enumerate(paths):
        im = Image.open(p).convert('RGB'); im.thumbnail((cell, cell))
        x, y = 10 + (i % cols) * (cell + 10), 10 + (i // cols) * (cell + 40)
        S.paste(im, (x, y + 30)); d.text((x, y + 8), os.path.basename(p), fill=(255, 255, 255))
    S.save(out)

if __name__ == '__main__':
    if len(sys.argv) < 4: sys.exit(__doc__)
    spec_path, video, outdir = sys.argv[1:4]; rtl = '--rtl' in sys.argv
    FFMPEG = shutil.which('ffmpeg') or sys.exit('ffmpeg not found on PATH')
    spec = json.load(open(spec_path)); pad = spec.get('pad', 28)
    for sub in ('raw', 'crop', 'framed'): os.makedirs(os.path.join(outdir, sub), exist_ok=True)
    crops = []
    for f in spec['frames']:
        key = f['key']; raw = os.path.join(outdir, 'raw', f'{key}.png')
        sharpest(video, f['t'], raw)
        x0, y0, x1, y1 = f.get('region', [0, 0, 1, 1])
        if rtl and not f.get('keep_ltr'): x0, x1 = 1 - x1, 1 - x0
        c = crop_to_detail(Image.open(raw).convert('RGB'), (x0, y0, x1, y1), pad)
        cp = os.path.join(outdir, 'crop', f'{key}.png'); c.save(cp); crops.append(cp)
        frame(c).save(os.path.join(outdir, 'framed', f'{key}.png'))
    contact_sheet(crops, os.path.join(outdir, 'contact-sheet.png'))
    print(f'{len(crops)} frames -> {outdir}/framed; check {outdir}/contact-sheet.png before building')
