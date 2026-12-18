#!/usr/bin/env python3
"""Frame sheets for review. Needs only ffmpeg.

contact  a still every --every seconds (default 2) of the whole film, plus one at the middle of any row
         that would otherwise get no tile (with --rows); prints which time and row each tile shows.
         A sheet is for layout, glitches and continuity. Copy is read from the full-size gate-4 frames.
move     every Nth frame between two times, tiled, for judging one move, transition, pop or freeze

Usage: python3 sheet.py contact film-v3.mp4 out.png [--rows rows.<cut>.json] [--every 2] [--cols 10] [--width 384]
       python3 sheet.py move film-v3.mp4 out.png <from-sec> <to-sec> [--every 5] [--cols 4] [--width 640]
--fps must be the film's frame rate (default 60): tiles are picked by frame number. Refuses to overwrite.
"""
import argparse, json, os, re, shutil, subprocess, sys

PAD = 'padding=6:margin=6:color=0x3C3C3C'  # dark grey: a white flash or a black frame still shows as a tile


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('mode', choices=['contact', 'move'])
    ap.add_argument('file')
    ap.add_argument('out')
    ap.add_argument('start', type=float, nargs='?')
    ap.add_argument('end', type=float, nargs='?')
    ap.add_argument('--rows')
    ap.add_argument('--every', type=float)
    ap.add_argument('--cols', type=int)
    ap.add_argument('--width', type=int)
    ap.add_argument('--fps', type=float, default=60)
    a = ap.parse_args()
    ff = os.environ.get('FFMPEG') or shutil.which('ffmpeg')
    if not ff:
        sys.exit('ffmpeg not found: install it or set FFMPEG=/path/to/ffmpeg')
    if os.path.exists(a.out):
        sys.exit('%s exists: pick a new name (sheets are versioned like renders)' % a.out)
    probe = subprocess.run([ff, '-hide_banner', '-i', a.file], capture_output=True, text=True).stderr
    m = re.search(r'Duration: (\d+):(\d+):([\d.]+)', probe)
    if not m:
        sys.exit('cannot read the duration of %s' % a.file)
    last = int((int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3))) * a.fps) - 1

    if a.mode == 'contact':
        every, cols, width = a.every or 2, a.cols or 10, a.width or 384
        rows = json.load(open(a.rows))['rows'] if a.rows else []
        step = max(1, int(round(every * a.fps)))
        grid, extra = set(range(0, last + 1, step)), set()
        for r in rows:
            f0, f1 = int(round(r['startSec'] * a.fps)), int(round((r['startSec'] + r['durationSec']) * a.fps))
            if not any(f0 <= f < f1 for f in grid):
                extra.add(min(last, (f0 + f1) // 2))
        if len(extra) > 80:  # ffmpeg's expression parser stops at about 100 terms
            sys.exit('%d rows get no tile at --every %g: use a smaller --every' % (len(extra), every))
        frames = sorted(grid | extra)
        sel = "select='%s'" % '+'.join(['not(mod(n\\,%d))' % step] + ['eq(n\\,%d)' % f for f in sorted(extra)])
        rowof = lambda f: next((r['id'] for r in rows if r['startSec'] <= f / a.fps < r['startSec'] + r['durationSec']), '')
        listing = ['%d:%.2fs%s' % (k, f / a.fps, ('/' + rowof(f)) if rows else '') for k, f in enumerate(frames)]
        what = '%d tiles, %d per row of the sheet, one every %g s%s' % (len(frames), cols, every, ' plus one per uncovered row' if rows else '')
    else:
        if a.start is None or a.end is None:
            sys.exit('move needs <from-sec> <to-sec>')
        every, cols, width = int(a.every or 5), a.cols or 4, a.width or 640
        f0, f1 = int(round(a.start * a.fps)), min(last, int(round(a.end * a.fps)))
        frames = list(range(f0, f1 + 1, every))
        sel = "select='between(n\\,%d\\,%d)*not(mod(n-%d\\,%d))'" % (f0, f1, f0, every)
        listing = []
        what = 'frames %d-%d every %d (%d tiles); tile k is frame %d + k*%d' % (f0, f1, every, len(frames), f0, every)
    grid = '%dx%d' % (cols, -(-len(frames) // cols))
    vf = '%s,scale=%d:-2,tile=%s:%s' % (sel, width, grid, PAD)
    r = subprocess.run([ff, '-hide_banner', '-loglevel', 'error', '-n', '-i', a.file, '-vf', vf, '-fps_mode', 'passthrough',
                        '-frames:v', '1', a.out], capture_output=True, text=True)
    if r.returncode != 0 or not os.path.exists(a.out):
        sys.exit(r.stderr.strip() or 'ffmpeg failed')
    print('%s: %s' % (a.out, what))
    for k in range(0, len(listing), 8):
        print('  ' + '  '.join(listing[k:k + 8]))


if __name__ == '__main__':
    main()
