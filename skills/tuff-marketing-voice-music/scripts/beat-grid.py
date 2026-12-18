#!/usr/bin/env python3
"""Measure a music bed's beat grid from the audio: tempo, first beat, first downbeat, loudness per bar.

Pure Python 3.8+ and ffmpeg (on PATH, or named by FFMPEG). No numpy. Assumes 4/4.
Onset envelopes at 200 Hz in three bands -> tempo and phase by comb scoring over the steady middle of the
track -> the downbeat is the beat position with the most low-end and harmonic-change weight -> dB per bar,
which shows the intro, the lift, the drops and the ending.

Usage: python3 beat-grid.py bed.wav [--min-bpm 70] [--max-bpm 140] [--json grid.json]
If the BPM printed is half or double what you hear, narrow the range around what you hear and run it again.
"""
import argparse, json, math, os, struct, subprocess, sys

FF = os.environ.get('FFMPEG', 'ffmpeg')
SR, HOP, RATE = 8000, 40, 200  # 200 Hz envelope


def band(path, af):
    raw = subprocess.run([FF, '-hide_banner', '-loglevel', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-af', af,
                          '-f', 's16le', '-'], capture_output=True, check=True).stdout
    x = struct.unpack('<%dh' % (len(raw) // 2), raw)
    return [math.sqrt(sum(v * v for v in x[i:i + HOP]) / HOP) for i in range(0, len(x) - HOP, HOP)]


def flux(env):
    return [0.0] + [max(0.0, math.log1p(env[i]) - math.log1p(env[i - 1])) for i in range(1, len(env))]


def db(seg):
    return round(20 * math.log10(max(1e-9, math.sqrt(sum(v * v for v in seg) / max(1, len(seg)))) / 32768), 1)


def analyse(path, lo_bpm, hi_bpm):
    full, low = band(path, 'anull'), band(path, 'lowpass=f=140')
    mid, hi = band(path, 'highpass=f=250,lowpass=f=2500'), band(path, 'highpass=f=3500')
    f_low, f_mid = flux(low), flux(mid)
    on = [a + b + c for a, b, c in zip(f_low, f_mid, flux(hi))]
    dur = len(on) / RATE
    a, b = dur * 0.25, dur * 0.8  # the steady middle: intros and endings mislead the comb

    def score(bpm, phase):
        period = 60 / bpm
        s, k, t = 0.0, 0, a + ((phase - a) % period)
        while t < b:
            i = int(t * RATE)
            s += max(on[max(0, i - 1):i + 3] or [0])
            k, t = k + 1, t + period
        return s / max(k, 1)

    # coarse: 0.25 BPM steps, phase in 10 ms steps across one beat; then refine both around the best
    coarse = ((score(bpm, ph / 100), bpm, ph / 100)
              for bpm in (lo_bpm + 0.25 * i for i in range(int((hi_bpm - lo_bpm) / 0.25) + 1))
              for ph in range(0, int(6000 / bpm) + 1))
    _, bpm, ph = max(coarse)
    _, bpm, ph = max((score(bpm + d / 1000, ph + e / 400), bpm + d / 1000, ph + e / 400)
                     for d in range(-150, 151, 5) for e in range(-8, 9))
    period, first = 60 / bpm, ph % (60 / bpm)
    # The comb's 20 ms window has a flat top, so finish with a weighted least-squares fit of the onset peaks
    # (sub-frame, parabolic) against the beat index: tempo and phase then land well under a millisecond.
    for _ in range(2):
        pts, k = [], math.ceil((a - first) / period)
        while first + k * period < b:
            i = int(round((first + k * period) * RATE))
            j = max(range(max(1, i - 4), min(len(on) - 1, i + 5)), key=lambda q: on[q])
            y0, y1, y2 = on[j - 1], on[j], on[j + 1]
            if y1 > 0 and abs(j - i) < 4:  # a peak on the window's edge is some other note
                den = y0 - 2 * y1 + y2
                pts.append((k, (j + (0.5 * (y0 - y2) / den if den else 0)) / RATE, y1))
            k += 1
        sw = sum(p[2] for p in pts)
        if len(pts) < 8 or not sw:
            break
        mk, mt = sum(p[0] * p[2] for p in pts) / sw, sum(p[1] * p[2] for p in pts) / sw
        period = sum(p[2] * (p[0] - mk) * (p[1] - mt) for p in pts) / sum(p[2] * (p[0] - mk) ** 2 for p in pts)
        first = (mt - mk * period) % period
    bpm = 60 / period
    beats, t = [], first
    while t < dur - 0.2:
        beats.append(t)
        t += period

    def weight(k):  # mean low and mid onset strength at beat position k of the bar, over the steady middle
        idx = [i for i in range(k, len(beats), 4) if a <= beats[i] <= b] or [k]
        pick = lambda f, i: max(f[max(0, int(beats[i] * RATE) - 2):int(beats[i] * RATE) + 6] or [0])
        return (sum(pick(f_low, i) for i in idx) / len(idx), sum(pick(f_mid, i) for i in idx) / len(idx))

    w = [weight(k) for k in range(4)]
    top_lo, top_md = max(x[0] for x in w) or 1, max(x[1] for x in w) or 1
    down = max(range(4), key=lambda k: w[k][0] / top_lo + w[k][1] / top_md)
    first_down = beats[down] if beats else first
    bar, bars, t = 4 * period, [], first_down
    while t + bar <= dur:
        s, e = int(t * RATE), int((t + bar) * RATE)
        bars.append({'bar': len(bars), 'at': round(t, 3), 'db': db(full[s:e]), 'lowDb': db(low[s:e])})
        t += bar
    return {'file': path, 'durationSec': round(dur, 3), 'bpm': round(bpm, 3), 'beatSec': round(period, 5),
            'barSec': round(bar, 5), 'firstBeatSec': round(first, 4), 'firstDownbeatSec': round(first_down, 4),
            'downbeatEvidence': [[round(x[0], 4), round(x[1], 4)] for x in w], 'bars': bars}


if __name__ == '__main__':
    p = argparse.ArgumentParser(prog=f'python3 {os.path.abspath(__file__)}',
                                description='Measure tempo, downbeat and per-bar loudness of a music bed.')
    p.add_argument('wav')
    p.add_argument('--min-bpm', type=float, default=70)
    p.add_argument('--max-bpm', type=float, default=140)
    p.add_argument('--json', help='also write the full grid (with bars) to this file, for bar-cut.py')
    o = p.parse_args()
    if not 30 <= o.min_bpm < o.max_bpm <= 240:
        sys.exit('need 30 <= --min-bpm < --max-bpm <= 240')
    r = analyse(o.wav, o.min_bpm, o.max_bpm)
    if o.json:
        with open(o.json, 'w') as f:
            json.dump(r, f, indent=1)
    bars = r.pop('bars')
    print(json.dumps(r, indent=1))
    print('bar  start_s     dB  low_dB')
    for x in bars:
        print(f"{x['bar']:3d} {x['at']:8.2f} {x['db']:6.1f} {x['lowDb']:7.1f}")
    if o.json:
        cut = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'bar-cut.py')
        print(f'next, to cut on bar lines: python3 {cut} {o.wav} {o.json} <out.wav> --keep <ranges>')
