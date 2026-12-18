#!/usr/bin/env python3
"""Dropped-layer scan for a 3D plate or any overlay video, on the rendered film. A dropped layer leaves
the bare backdrop for a frame, so the frame's edge energy (mean Sobel gradient of luma, 320x180) collapses.

The window is <from> = the first frame with the plate FULLY in, to <to> = the last frame with it fully in
(read both off a move sheet). Frames are reported by region:
  build-in   the first --edge-sec of the window (the plate may still be arriving: low frames are a hint)
  interior   the rest: any low frame or one-frame drop here FAILS
  build-out  the last --edge-sec (the plate may already be leaving: low frames are a hint)
Low = under 25% of the interior median; drop = under half of both neighbours. Needs only ffmpeg.
Judge plates on rendered video like this, never on single stills.

Usage: python3 layer_drops.py film-v3.mp4 <from-sec> <to-sec> [label] [--fps 60] [--edge-sec 0.3]
Exit code 1 when the interior has a low frame or a drop.
"""
import argparse, os, re, shutil, subprocess, sys

NUM = r'([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)'  # ffmpeg prints small values as 6.94444e-05


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('file')
    ap.add_argument('start', type=float)
    ap.add_argument('end', type=float)
    ap.add_argument('label', nargs='?', default='window')
    ap.add_argument('--fps', type=float, default=60)
    ap.add_argument('--edge-sec', type=float, default=0.3)
    a = ap.parse_args()
    ff = os.environ.get('FFMPEG') or shutil.which('ffmpeg')
    if not ff:
        sys.exit('ffmpeg not found: install it or set FFMPEG=/path/to/ffmpeg')
    vf = 'scale=320:180,format=yuv420p,sobel=planes=1,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-'
    r = subprocess.run([ff, '-hide_banner', '-nostats', '-loglevel', 'error', '-ss', str(a.start), '-t', str(a.end - a.start),
                        '-i', a.file, '-map', '0:v:0', '-vf', vf, '-f', 'null', '-'], capture_output=True, text=True)
    e = [float(v) for v in re.findall(r'YAVG=' + NUM, r.stdout)]
    n = len(e)
    edge = int(round(a.edge_sec * a.fps))
    if n < 2 * edge + 3:
        sys.exit('too few frames measured (%d) for a %.2f s edge on each side: %s' % (n, a.edge_sec, r.stderr.strip()[-300:]))
    region = lambda i: 'build-in' if i < edge else 'build-out' if i >= n - edge else 'interior'
    inner = sorted(e[edge:n - edge])
    med = inner[len(inner) // 2]
    t = lambda i: '%.3f' % (a.start + i / a.fps)
    found = {'build-in': [], 'interior': [], 'build-out': []}
    for i, v in enumerate(e):
        low = v < 0.25 * med
        drop = 0 < i < n - 1 and v < 0.5 * min(e[i - 1], e[i + 1])
        if low or drop:
            found[region(i)].append('%s s (%.2f, %s)' % (t(i), v, 'low+drop' if low and drop else 'low' if low else 'drop'))
    print('%s: %d frames %s-%s s, interior edge energy median %.2f, min %.2f' % (a.label, n, t(0), t(n - 1), med, min(inner)))
    for name in ('build-in', 'interior', 'build-out'):
        hits = found[name]
        print('  %-9s %d flagged%s' % (name, len(hits), (': ' + '; '.join(hits[:12]) + (' ...' if len(hits) > 12 else '')) if hits else ''))
    if found['interior']:
        print('FAIL: interior frames lost the layer. Check them on a move sheet; if the window was not fully-in, narrow it.')
        sys.exit(1)
    if found['build-in'] or found['build-out']:
        print('PASS interior. Edge frames flagged: expected while the plate builds in or out; confirm on a move sheet.')
    else:
        print('PASS')


if __name__ == '__main__':
    main()
