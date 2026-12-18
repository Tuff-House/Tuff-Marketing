#!/usr/bin/env python3
"""Motion smoothness of a video: the mean absolute luma change between consecutive frames (160x90),
and the one-frame pops in it. A pop is a candidate, not a verdict: look at each one on a move sheet.

  spike  a change far above its neighbours: a hitch or jump, a hard cut, or a scripted discrete change
  dip    a change far below its neighbours inside steady motion: a stutter (repeated or dropped frame),
         or a discrete change such as a counter tick

Allowed pops: scripted hard or carry cuts, and scripted discrete changes (a counter tick, a caret blink,
a tap), each confirmed on a move sheet. Needs only ffmpeg.

Usage: python3 motion_pops.py film-v3.mp4 [--fps 60] [--from 41.0 --to 52.5] [--curve]
  --curve   also print the curve: the largest change in each 0.1 s, ten per line
Exit code 1 when any pop is found.
"""
import argparse, os, re, shutil, subprocess, sys

NUM = r'([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)'  # ffmpeg prints small values as 6.94444e-05


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('file')
    ap.add_argument('--fps', type=float, default=60)
    ap.add_argument('--from', dest='start', type=float, default=0.0)
    ap.add_argument('--to', dest='end', type=float)
    ap.add_argument('--curve', action='store_true')
    a = ap.parse_args()
    ff = os.environ.get('FFMPEG') or shutil.which('ffmpeg')
    if not ff:
        sys.exit('ffmpeg not found: install it or set FFMPEG=/path/to/ffmpeg')
    window = ['-ss', str(a.start)] + (['-t', str(a.end - a.start)] if a.end else [])
    # tblend=difference gives |frame n - frame n-1| per pixel; its mean luma is the change at frame n.
    vf = 'scale=160:90,format=yuv420p,tblend=all_mode=difference,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-'
    r = subprocess.run([ff, '-hide_banner', '-nostats', '-loglevel', 'error'] + window +
                       ['-i', a.file, '-map', '0:v:0', '-vf', vf, '-f', 'null', '-'], capture_output=True, text=True)
    d = [0.0] + [float(v) for v in re.findall(r'YAVG=' + NUM, r.stdout)]
    n = len(d)
    if n < 6:
        sys.exit('too few frames measured (%d): %s' % (n, r.stderr.strip()[-300:]))
    print('%d frames, %.2f s from %.2f s' % (n, n / a.fps, a.start))
    if a.curve:
        step = max(1, int(round(a.fps / 10)))
        line = [max(d[i:i + step]) for i in range(0, n, step)]
        for s in range(0, len(line), 10):
            print('%6.1fs  %s' % (a.start + s / 10.0, ' '.join('%5.2f' % v for v in line[s:s + 10])))
    pops = []
    for i in range(2, n - 2):
        nb = sorted([d[i - 2], d[i - 1], d[i + 1], d[i + 2]])
        med = (nb[1] + nb[2]) / 2
        if d[i] > 0.6 and d[i] > 2.2 * med + 0.4:
            pops.append((i, d[i], med, 'spike (check a move sheet: hitch, jump, hard cut, or a scripted discrete change)'))
        elif med > 0.8 and d[i] < 0.35 * med:
            pops.append((i, d[i], med, 'dip (check a move sheet: stutter, or a discrete change such as a counter tick)'))
    print('pops: %d' % len(pops))
    for i, v, med, kind in pops:
        print('  frame %d (%.3f s): change %.2f vs neighbours %.2f  %s' % (i, a.start + i / a.fps, v, med, kind))
    if pops:
        print('Allowed only if each is a scripted hard or carry cut, or a scripted discrete change, confirmed on a move sheet.')
    sys.exit(1 if pops else 0)


if __name__ == '__main__':
    main()
