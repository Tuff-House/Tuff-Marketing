#!/usr/bin/env python3
"""Loudness master for a rendered film (or a mix WAV): one gain, plus a true-peak limiter only when the gain
would push the peak over the ceiling. Never dynamic loudnorm on a mix: it changes the voice-to-music balance.
Video stream copied; never overwrites. Needs only ffmpeg.

  1. measure integrated loudness I and true peak TP (ebur128 peak=true)
  2. gain = target - I
  3. TP + gain <= ceiling: apply volume=<gain>dB, done
  4. otherwise: the gain, then aresample=192000, alimiter at (ceiling - 0.3 dB), aresample=48000
  5. re-measure: FAIL if TP > ceiling or I is more than 0.5 LU off target
  6. report the limiter's peak reduction; WARN above 6 dB: rebalance the mix instead (an approved film took 3.8 dB)
  7. with --spans: voice-minus-music loudness before and after; FAIL if it moves more than 1 LU

Targets come from the brand pack's mix section or tuff-marketing-voice-music; defaults -14 LUFS, ceiling -1.5 dBTP.
Spans file (from the rows file and manifest): [{"from": 0.15, "to": 3.4, "kind": "voice"},
                                               {"from": 226.0, "to": 229.0, "kind": "music"}, ...]

Usage: python3 master.py film-v3.unmastered.mp4 film-v3.mp4 [--lufs -14] [--tp -1.5] [--spans mix-spans.json]
Exit code 1 on FAIL (the output is kept; master again to the next -vN), 2 on bad input.
"""
import argparse, json, os, re, shutil, subprocess, sys

NUM = r'([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?|-inf)'
FF = os.environ.get('FFMPEG') or shutil.which('ffmpeg')


def loudness(path, ranges=None):
    """Integrated LUFS and true peak dBTP of the file, or of only the given (from, to) ranges."""
    af = 'ebur128=peak=true'
    if ranges:
        af = "aselect='%s',asetpts=N/SR/TB,%s" % ('+'.join('between(t\\,%.3f\\,%.3f)' % r for r in ranges), af)
    err = subprocess.run([FF, '-hide_banner', '-nostats', '-i', path, '-vn', '-af', af, '-f', 'null', '-'],
                         capture_output=True, text=True).stderr
    s = err[err.rfind('Summary:'):]
    i, tp = re.search(r'I:\s+' + NUM + ' LUFS', s), re.search(r'Peak:\s+' + NUM + ' dBFS', s)
    if not i or not tp:
        sys.exit('cannot measure %s:\n%s' % (path, err[-400:]))
    return float(i.group(1)), float(tp.group(1))


def balance(path, spans):
    voice = [(s['from'], s['to']) for s in spans if s.get('kind') == 'voice']
    music = [(s['from'], s['to']) for s in spans if s.get('kind') == 'music']
    if not voice or not music:
        sys.exit('--spans needs at least one "voice" and one "music" span')
    return loudness(path, voice)[0] - loudness(path, music)[0]


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('src')
    ap.add_argument('out')
    ap.add_argument('--lufs', type=float, default=-14.0)
    ap.add_argument('--tp', type=float, default=-1.5, help='true-peak ceiling, dBTP')
    ap.add_argument('--spans')
    ap.add_argument('--bitrate', default='256k')
    a = ap.parse_args()
    if not FF:
        sys.exit('ffmpeg not found: install it or set FFMPEG=/path/to/ffmpeg')
    if not os.path.isfile(a.src):
        print('no such file: ' + a.src, file=sys.stderr)
        sys.exit(2)
    if os.path.exists(a.out) or os.path.abspath(a.out) == os.path.abspath(a.src):
        print('%s exists: masters are never overwritten, pick the next -vN name' % a.out, file=sys.stderr)
        sys.exit(2)
    spans = json.load(open(a.spans)) if a.spans else None

    i0, tp0 = loudness(a.src)
    gain = a.lufs - i0
    peak = tp0 + gain
    limit = peak > a.tp
    af = 'volume=%.2fdB' % gain
    if limit:
        lin = 10 ** ((a.tp - 0.3) / 20)
        af += ',aresample=192000,alimiter=limit=%.4f:attack=5:release=50:level=disabled:latency=1,aresample=48000' % lin
    print('source    I %.2f LUFS, TP %.2f dBTP -> gain %+.2f dB, peak would be %.2f dBTP: %s'
          % (i0, tp0, gain, peak, 'limiter at %.1f dBTP' % (a.tp - 0.3) if limit else 'gain only'))
    video = os.path.splitext(a.out)[1].lower() in ('.mp4', '.mov', '.mkv', '.m4v')
    codec = (['-map', '0:v:0', '-map', '0:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', a.bitrate, '-movflags', '+faststart']
             if video else ['-vn', '-c:a', 'pcm_s16le'])
    r = subprocess.run([FF, '-hide_banner', '-nostats', '-loglevel', 'error', '-n', '-i', a.src, '-af', af, '-ar', '48000']
                       + codec + [a.out], capture_output=True, text=True)
    if r.returncode != 0 or not os.path.exists(a.out):
        sys.exit('encode failed:\n' + r.stderr[-600:])

    i1, tp1 = loudness(a.out)
    fails, warns = [], []
    if tp1 > a.tp:
        fails.append('true peak %.2f dBTP is over the %.2f ceiling' % (tp1, a.tp))
    if abs(i1 - a.lufs) > 0.5:
        fails.append('integrated %.2f LUFS is %.2f LU off the %.1f target' % (i1, i1 - a.lufs, a.lufs))
    if limit:
        reduction = peak - tp1
        print('limiter   peak reduction about %.1f dB' % reduction)
        if reduction > 6:
            warns.append('the limiter takes %.1f dB off the peaks: rebalance the mix instead (tuff-marketing-voice-music)' % reduction)
    if spans:
        b0, b1 = balance(a.src, spans), balance(a.out, spans)
        print('balance   voice minus music %.2f LU before, %.2f LU after' % (b0, b1))
        if abs(b1 - b0) > 1:
            fails.append('voice-minus-music moved %.2f LU' % (b1 - b0))
    print('master    %s: I %.2f LUFS, TP %.2f dBTP   (gate %.1f +/- 0.5, TP <= %.1f)' % (a.out, i1, tp1, a.lufs, a.tp))
    for w in warns:
        print('WARN ' + w)
    if fails:
        print('FAIL master: ' + '; '.join(fails) + '. Kept %s; fix the mix and master again to the next -vN.' % a.out)
        sys.exit(1)
    print('PASS master. Keep the .unmastered file beside it; run check_render.py on the master next.')


if __name__ == '__main__':
    main()
