#!/usr/bin/env python3
"""Narration sync on the master: finds every narration clip in the rendered mix and reports how far it
sits from its scripted place. It cross-correlates each clip's 10 ms loudness envelope with the mix's
envelope within +/- --search seconds of the scripted time. Needs only ffmpeg.

Clips file, built from the rows file and the narration manifest (never typed by hand; paths relative to
the current directory; "at" = film seconds where the clip should start = row startSec + voStartSec):
  [{"id": "R1", "wav": "public/narration/hero-en/R1.wav", "at": 0.15}, ...]
No rows file means no expected times: STOP, this check cannot be judged. A wide --search can locate clips
for diagnosis only; a located time is never the expected time.

Per clip: an offset in ms when found (correlation r >= --min-r), "not found (best r ...)" when not, or an
error when the WAV can't be read (the run continues). Pass: every clip found within --tol-ms of its place.
"Not found" means music or SFX too loud there, a different take, a wrong "at", or no clip in the mix.

Usage: python3 vo_sync.py film-v3.mp4 clips.json [--search 0.5] [--tol-ms 30] [--min-r 0.5]
Exit code 1 on any failure, 2 when the master itself can't be read.
"""
import argparse, json, math, os, shutil, subprocess, sys
from array import array

RATE = 8000
WIN = RATE // 100  # 10 ms


def decode(ff, path):
    if not os.path.isfile(path):
        return None, 'no such file'
    r = subprocess.run([ff, '-hide_banner', '-loglevel', 'error', '-i', path, '-vn', '-ac', '1', '-ar', str(RATE),
                        '-f', 's16le', '-'], capture_output=True)
    if r.returncode != 0 or not r.stdout:
        return None, (r.stderr.decode(errors='replace').strip().splitlines() or ['no audio'])[-1]
    s = array('h')
    s.frombytes(r.stdout[:len(r.stdout) // 2 * 2])
    if sys.byteorder == 'big':
        s.byteswap()
    return s, ''


def envelope(s):
    return [math.sqrt(sum(x * x for x in s[i:i + WIN]) / WIN) for i in range(0, len(s) - WIN + 1, WIN)]


def corr(a, b):
    n = len(a)
    ma, mb = sum(a) / n, sum(b) / n
    sab = sum((x - ma) * (y - mb) for x, y in zip(a, b))
    sa = math.sqrt(sum((x - ma) ** 2 for x in a))
    sb = math.sqrt(sum((y - mb) ** 2 for y in b))
    return sab / (sa * sb) if sa > 0 and sb > 0 else 0.0


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('master')
    ap.add_argument('clips')
    ap.add_argument('--search', type=float, default=0.5)
    ap.add_argument('--tol-ms', type=float, default=30)
    ap.add_argument('--min-r', type=float, default=0.5)
    a = ap.parse_args()
    ff = os.environ.get('FFMPEG') or shutil.which('ffmpeg')
    if not ff:
        sys.exit('ffmpeg not found: install it or set FFMPEG=/path/to/ffmpeg')
    clips = json.load(open(a.clips))
    m, why = decode(ff, a.master)
    if m is None:
        print('cannot read the master %s: %s' % (a.master, why), file=sys.stderr)
        sys.exit(2)
    mix = envelope(m)
    reach = int(round(a.search * 100))
    tally = {'ok': [], 'off': [], 'not found': [], 'error': []}
    for c in clips:
        s, why = decode(ff, c['wav'])
        if s is None:
            print('  %-10s at %8.3f s: ERROR %s (%s)' % (c['id'], c['at'], why, c['wav']))
            tally['error'].append(c['id'])
            continue
        env = envelope(s)[:800]  # the first 8 s are enough to place a clip
        at = int(round(c['at'] * 100))
        best, best_off = -2.0, 0
        for off in range(-reach, reach + 1):
            i = at + off
            if 0 <= i and i + len(env) <= len(mix) and len(env) > 1:
                r = corr(env, mix[i:i + len(env)])
                if r > best:
                    best, best_off = r, off
        if best < a.min_r:
            print('  %-10s at %8.3f s: not found (best r %.2f)' % (c['id'], c['at'], max(best, 0.0)))
            tally['not found'].append(c['id'])
            continue
        ms = best_off * 10
        ok = abs(ms) <= a.tol_ms
        print('  %-10s at %8.3f s: %+5d ms  (r %.2f)  %s' % (c['id'], c['at'], ms, best, 'ok' if ok else 'OFF'))
        tally['ok' if ok else 'off'].append(c['id'])
    print('sync: %d/%d clips found within %g ms; %d off, %d not found, %d errors'
          % (len(tally['ok']), len(clips), a.tol_ms, len(tally['off']), len(tally['not found']), len(tally['error'])))
    bad = tally['off'] + tally['not found'] + tally['error']
    if bad:
        for k in ('off', 'not found', 'error'):
            if tally[k]:
                print('  %s: %s' % (k, ', '.join(tally[k])))
        print('FAIL vo_sync')
        sys.exit(1)
    print('PASS vo_sync')


if __name__ == '__main__':
    main()
