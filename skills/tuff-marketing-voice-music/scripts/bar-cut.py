#!/usr/bin/env python3
"""Cut a music bed shorter or longer on bar lines of its measured beat grid, then verify every seam.

Pure Python 3.8+, no dependencies. Reads 16-bit PCM WAV (convert others: ffmpeg -i in -c:a pcm_s16le in16.wav).
Each seam is an equal-power crossfade that ENDS on the bar line, so every downbeat after a seam is the
incoming segment's own attack and the grid stays continuous. Never time-stretch music to fit.

Usage:
  python3 bar-cut.py bed.wav grid.json out.wav --keep start-8,40-end [--xfade-ms 30] [--length 30] [--fade-out 2.5]

  grid.json   written by: python3 beat-grid.py bed.wav --json grid.json (in this folder)
  --keep      bar ranges, counted from the first downbeat (bar 0); a-b keeps bars a..b-1.
              'start' (first range only) begins at the file start, keeping any pickup before bar 0.
              'end' (last range only) runs to the file end, keeping the last chord's natural ring.
              Shorter:  start-8,40-end       (intro, then jump to the bars before the final chord)
              Longer:   start-24,8-24,24-end (bars 8..23 play twice: repeat whole 4- or 8-bar phrases)
"""
import argparse, array, json, math, os, sys, wave


def max_step(x, ch, a, b):  # largest sample-to-sample jump in frames a..b, any channel
    a, b = max(1, a), min(len(x) // ch, b)
    return max((abs(x[i * ch + c] - x[(i - 1) * ch + c]) for i in range(a, b) for c in range(ch)), default=0)


def main():
    p = argparse.ArgumentParser(prog=f'python3 {os.path.abspath(__file__)}',
                                description='Cut a music bed on bar lines with equal-power crossfades.')
    p.add_argument('src'), p.add_argument('grid'), p.add_argument('out')
    p.add_argument('--keep', required=True)
    p.add_argument('--xfade-ms', type=float, default=30.0)
    p.add_argument('--length', type=float, default=0.0, help='trim the output to this many seconds, before the fade')
    p.add_argument('--fade-out', type=float, default=0.0, help='seconds of cosine fade at the very end')
    o = p.parse_args()
    if os.path.exists(o.out):
        sys.exit(f'{o.out} exists: versions get new names, never overwrite')
    g = json.load(open(o.grid))
    bar, d0 = g['barSec'], g['firstDownbeatSec']
    with wave.open(o.src) as w:
        if w.getsampwidth() != 2:
            sys.exit('16-bit PCM only: ffmpeg -i in.wav -c:a pcm_s16le in16.wav')
        sr, ch, n = w.getframerate(), w.getnchannels(), w.getnframes()
        src = array.array('h', w.readframes(n))
    if sys.byteorder == 'big':
        src.byteswap()
    at = lambda k: int(round((d0 + k * bar) * sr))  # frame of bar line k
    ranges = [r.split('-') for r in o.keep.split(',')]
    segs = []
    for i, (a, b) in enumerate(ranges):
        if (a == 'start' and i) or (b == 'end' and i != len(ranges) - 1):
            sys.exit("'start' may open only the first range and 'end' close only the last")
        s = 0 if a == 'start' else at(int(a))
        e = n if b == 'end' else at(int(b))
        if not 0 <= s < e <= n:
            sys.exit(f'range {a}-{b} falls outside the file ({n / sr:.2f} s)')
        segs.append((s, e, a, b))
    xf = max(1, int(sr * o.xfade_ms / 1000))
    out = array.array('h', src[segs[0][0] * ch:segs[0][1] * ch])
    if segs[0][0] > 0:  # a 5 ms fade-in when the cut starts mid-file, against a click
        for f in range(min(len(out) // ch, int(sr * 0.005))):
            for c in range(ch):
                out[f * ch + c] = int(out[f * ch + c] * f / (sr * 0.005))
    origin = d0 if segs[0][0] == 0 else 0.0  # output time of the first bar line
    bars_so_far = (segs[0][1] - at(0 if segs[0][2] == 'start' else int(segs[0][2]))) / (bar * sr)
    report = [{'source': f'{segs[0][2]}-{segs[0][3]}', 'outStartSec': 0.0}]
    for s, e, a, b in segs[1:]:
        lead = min(xf, s)  # the incoming segment starts `lead` frames before its bar line
        seam = len(out) // ch  # the bar line lands here
        base = (seam - lead) * ch
        for f in range(lead):
            p_ = (f + 0.5) / lead
            g_out, g_in = math.cos(p_ * math.pi / 2), math.sin(p_ * math.pi / 2)
            for c in range(ch):
                v = out[base + f * ch + c] * g_out + src[(s - lead + f) * ch + c] * g_in
                out[base + f * ch + c] = max(-32768, min(32767, int(round(v))))
        out.extend(src[s * ch:e * ch])
        expected = origin + round(bars_so_far) * bar
        step = max_step(out, ch, seam - lead - 2, seam + lead + 2)
        near = max(max_step(src, ch, segs[len(report) - 1][1] - lead - 2, segs[len(report) - 1][1] + 2),
                   max_step(src, ch, s - lead - 2, s + lead + 2))
        report.append({'source': f'{a}-{b}', 'outStartSec': round(seam / sr, 4),
                       'gridErrorMs': round((seam / sr - expected) * 1000, 3), 'click': step > 1.25 * near + 300})
        if b != 'end':
            bars_so_far += int(b) - int(a)
    total = len(out) // ch
    if o.length:
        if o.length * sr > total:
            print(f'note: the cut is only {total / sr:.2f} s, shorter than --length {o.length}', file=sys.stderr)
        total = min(total, int(round(o.length * sr)))
        del out[total * ch:]
    fade = min(total, int(sr * o.fade_out))
    for f in range(fade):
        gain = math.cos((f + 1) / fade * math.pi / 2)
        for c in range(ch):
            i = (total - fade + f) * ch + c
            out[i] = int(out[i] * gain)
    if sys.byteorder == 'big':
        out.byteswap()
    with wave.open(o.out, 'wb') as w:
        w.setnchannels(ch), w.setsampwidth(2), w.setframerate(sr)
        w.writeframes(out.tobytes())
    print(json.dumps({'out': o.out, 'durationSec': round(total / sr, 3), 'bpm': g.get('bpm'), 'segments': report}, indent=1))
    bad = [r for r in report[1:] if abs(r['gridErrorMs']) >= 1 or r['click']]
    if bad:
        sys.exit(f'{len(bad)} seam(s) off the grid or clicking: check the grid and the ranges')


if __name__ == '__main__':
    main()
