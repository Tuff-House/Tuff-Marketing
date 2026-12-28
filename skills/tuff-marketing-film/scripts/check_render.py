#!/usr/bin/env python3
"""Render QA on one finished video. Never modifies the input. Needs only ffmpeg (no ffprobe).

Gates (defaults match the tuff-marketing-film skill; flags change them):
  duration  the VIDEO's frames / fps match --expect-sec (the rows total) within one frame; the
            container can run longer because of the audio, so it is only reported
  loudness  integrated --lufs +/- --tol LUFS, true peak <= --tp dBTP (default -1.5, the family's
            delivery ceiling: master.py and loudness.py master to the same number)
  black     no black segment >= 0.1 s, except within --edge-sec of either end or inside a span with "black": true
  freeze    each WHOLE freeze is judged against the strictest span kind it touches: ui 1.5 s, type 3.0 s,
            hold 3.5 s (time outside every span counts as ui); only time inside "end" spans is exempt
  flash     max frame-to-frame mean-luma jump <= 40 (160x90, 0-255); warns on > 3 jumps above 20 in 1 s

Spans file: [{"from": 0, "to": 12.4, "kind": "type", "label": "R1"},
             {"from": 96.0, "to": 99.5, "kind": "hold", "label": "R14", "black": true}, ...]
Freezes are measured on --crop x,y,w,h (source pixels) when given: crop to the content so small-area
motion (a clock hand, a caret) counts. Every freeze FAIL needs a look on a move sheet before any fix.

Usage: python3 check_render.py film-v3.mp4 [--fps 60] [--spans spans.json] [--expect-sec 229.5]
       [--crop 960,0,960,1080] [--freeze-db -50] [--lufs -14] [--tol 1] [--tp -1.5] [--edge-sec 1.0]
Exit code 1 on any failure, 2 on bad input.
"""
import argparse, json, os, re, shutil, subprocess, sys

LIMIT = {'ui': 1.5, 'type': 3.0, 'hold': 3.5}
NUM = r'([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)'  # ffmpeg prints small values as 6.94444e-05


def run(args):
    ff = os.environ.get('FFMPEG') or shutil.which('ffmpeg')
    if not ff:
        sys.exit('ffmpeg not found: install it or set FFMPEG=/path/to/ffmpeg')
    r = subprocess.run([ff, '-hide_banner', '-nostats'] + args, capture_output=True, text=True)
    return r.stdout, r.stderr


def minus(a, b, cuts):
    """Parts of [a, b] outside every (from, to) in cuts."""
    parts = [(a, b)]
    for c0, c1 in cuts:
        parts = [p for lo, hi in parts for p in ((lo, min(hi, c0)), (max(lo, c1), hi)) if p[1] - p[0] > 1e-6]
    return parts


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('file')
    ap.add_argument('--fps', type=float, default=60)
    ap.add_argument('--spans')
    ap.add_argument('--expect-sec', type=float)
    ap.add_argument('--crop')
    ap.add_argument('--freeze-db', type=float, default=-50)
    ap.add_argument('--lufs', type=float, default=-14.0)
    ap.add_argument('--tol', type=float, default=1.0)
    ap.add_argument('--tp', type=float, default=-1.5, help='true-peak ceiling, dBTP')
    ap.add_argument('--edge-sec', type=float, default=1.0)
    a = ap.parse_args()
    if not os.path.isfile(a.file):
        print('no such file: ' + a.file, file=sys.stderr)
        sys.exit(2)
    spans = json.load(open(a.spans)) if a.spans else []
    fails, warns, notes = [], [], []

    _, err = run(['-i', a.file, '-vn', '-af', 'ebur128=peak=true', '-f', 'null', '-'])
    m = re.search(r'Duration: (\d+):(\d+):([\d.]+)', err)
    cdur = int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3)) if m else float('nan')
    summ = err[err.rfind('Summary:'):]
    val = lambda pat: float(re.search(pat, summ).group(1)) if re.search(pat, summ) else float('nan')
    lufs, tp, lra = val(r'I:\s+' + NUM + ' LUFS'), val(r'Peak:\s+' + NUM + ' dBFS'), val(r'LRA:\s+' + NUM + ' LU')
    if not (a.lufs - a.tol <= lufs <= a.lufs + a.tol):
        fails.append('loudness: integrated %s LUFS is outside %s +/- %s' % (lufs, a.lufs, a.tol))
    if not tp <= a.tp:
        fails.append('loudness: true peak %s dBTP is above %s' % (tp, a.tp))

    fz = 'freezedetect=n=%gdB:d=%g' % (a.freeze_db, LIMIT['ui'])
    if a.crop:
        x, y, w, h = [int(v) for v in a.crop.split(',')]
        fz = 'crop=%d:%d:%d:%d,%s' % (w, h, x, y, fz)
    luma = 'blackdetect=d=0.1:pix_th=0.10,scale=160:90,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-'
    graph = '[0:v:0]split=2[a][b];[a]%s,nullsink;[b]%s[v]' % (fz, luma)
    out, err = run(['-loglevel', 'info', '-i', a.file, '-filter_complex', graph, '-map', '[v]', '-f', 'null', '-'])
    y = [float(v) for v in re.findall(r'YAVG=' + NUM, out)]
    vdur = len(y) / a.fps
    if not y:
        fails.append('no video frames measured: ' + err.strip()[-200:])
    if a.expect_sec is not None and not abs(vdur - a.expect_sec) <= 1.0 / a.fps + 1e-6:
        fails.append('duration: video %.3f s (%d frames), expected %.3f s' % (vdur, len(y), a.expect_sec))

    for s, e in [(float(p), float(q)) for p, q in re.findall(r'black_start:' + NUM + r' black_end:' + NUM, err)]:
        edge = s <= a.edge_sec or e >= vdur - a.edge_sec
        ok = any(sp.get('black') and sp['from'] - 0.05 <= s and e <= sp['to'] + 0.05 for sp in spans)
        why = ' at an edge' if edge else ' in a span marked "black": true' if ok else ''
        (warns if edge or ok else fails).append('black %.2f-%.2f s (%.2f s)%s' % (s, e, e - s, why))

    starts = [float(v) for v in re.findall(r'freeze_start: ' + NUM, err)]
    ends = [float(v) for v in re.findall(r'freeze_end: ' + NUM, err)]
    freezes = [(s, ends[i] if i < len(ends) else vdur) for i, s in enumerate(starts)]
    ends_ex = [(sp['from'], sp['to']) for sp in spans if sp.get('kind') == 'end']
    for s, e in freezes:
        for lo, hi in minus(s, e, ends_ex):
            if hi - lo < 0.2:
                continue
            touched = [sp for sp in spans if sp.get('kind') != 'end' and min(hi, sp['to']) - max(lo, sp['from']) > 0.05]
            kinds = [sp.get('kind', 'ui') for sp in touched]
            if any(q - p > 0.05 for p, q in minus(lo, hi, [(sp['from'], sp['to']) for sp in spans])):
                kinds.append('ui')  # part of the freeze lies outside every span
            kind = min(kinds or ['ui'], key=lambda k: LIMIT.get(k, LIMIT['ui']))
            labels = ','.join(sp.get('label', '?') for sp in touched) or '-'
            bad = hi - lo > LIMIT.get(kind, LIMIT['ui']) + 0.05
            notes.append('  %7.2f-%7.2f s  %5.2f s  strictest %-5s touches %-16s %s' % (lo, hi, hi - lo, kind, labels, 'FAIL' if bad else 'ok'))
            if bad:
                fails.append('freeze %.2f-%.2f s (%.2f s): over the %s s limit of a %s span (%s)' % (lo, hi, hi - lo, LIMIT.get(kind, 1.5), kind, labels))

    jumps = [abs(y[i] - y[i - 1]) for i in range(1, len(y))]
    big = [i + 1 for i, j in enumerate(jumps) if j > 20]
    worst = max(range(len(jumps)), key=lambda i: jumps[i]) if jumps else -1
    fails += ['flash: luma jump %.1f at frame %d (%.3f s)' % (j, i + 1, (i + 1) / a.fps) for i, j in enumerate(jumps) if j > 40]
    for i, n in enumerate(big):
        if len([k for k in big[i:] if k < n + a.fps]) > 3:
            warns.append('flash: more than 3 jumps above 20 within 1 s from %.2f s' % (n / a.fps))
            break

    print('file      %s' % a.file)
    print('duration  video %.3f s (%d frames at %g fps); container %.3f s (may include an audio tail)' % (vdur, len(y), a.fps, cdur))
    print('loudness  I %s LUFS, true peak %s dBTP, LRA %s LU   (gate %s +/- %s, <= %s)' % (lufs, tp, lra, a.lufs, a.tol, a.tp))
    crop = ' on crop ' + a.crop if a.crop else ''
    print('freeze    %d detected over %.1f s at %g dB%s   (ui 1.5, type 3.0, hold 3.5; end exempt)'
          % (len(freezes), LIMIT['ui'], a.freeze_db, crop))
    print('\n'.join(notes)) if notes else None
    if worst >= 0:
        print('flash     max luma jump %.1f at %.3f s; %d jumps above 20   (gate <= 40)' % (jumps[worst], (worst + 1) / a.fps, len(big)))
    for w in warns:
        print('warning   ' + w)
    if fails:
        print('FAIL check_render (%d)\n- %s' % (len(fails), '\n- '.join(fails)))
        if any(f.startswith('freeze') for f in fails):
            print('Look at every freeze FAIL on a move sheet (sheet.py move) before fixing: small-area motion can read as a freeze.')
        sys.exit(1)
    print('PASS check_render')


if __name__ == '__main__':
    main()
