#!/usr/bin/env python3
"""Loudness without reshaping: measure, match voice options with one gain each, master a mix.

No loudnorm: its dynamic mode flattens a bed's arc and pulls music up toward the voice. Every change is one
linear gain, plus a true-peak limiter in master mode only. Python 3.8+ and ffmpeg (or FFMPEG=path).
  measure FILE... [--spans S|--spans-file F] [--bed-base -12 [--narration -16]]
  gain    --out-dir DIR FILE... [--target -16] [--ceiling -1.5]
  master  IN OUT [--target -14] [--ceiling -1.5] [--encode-headroom 0.5] [--spans S|--spans-file F]
What each mode checks: references/mix-and-master.md. Never overwrites; a failed render leaves no file; a master
that fails its checks is kept as <name>.FAILED.<ext>. Exit 0 pass, 1 a check failed, 2 usage or ffmpeg error.
"""
import argparse, math, os, re, subprocess, sys

sys.dont_write_bytecode = True  # no __pycache__ left in the skill folder
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from duck import read_spans  # noqa: E402  (same span format as duck.py)

FF, MARGIN = os.environ.get('FFMPEG', 'ffmpeg'), 1.0  # music-only stretches stay 1 s clear of narration
AAC = ['-c:a', 'aac', '-b:a', '256k', '-ar', '48000']
fmt = lambda m: f"I {m['I']:.1f} LUFS  TP {m['TP']:.1f} dBTP  LRA {m['LRA']:.1f} LU"


def die(msg, code=2):
    sys.exit(print(f'loudness: {msg}', file=sys.stderr) or code)


def measure(path, select=None):
    af = (f"aselect='{select}',asetpts=N/SR/TB," if select else '') + 'ebur128=peak=true'
    r = subprocess.run([FF, '-hide_banner', '-nostats', '-i', path, '-vn', '-af', af, '-f', 'null', '-'], capture_output=True, text=True)
    s = r.stderr[r.stderr.rfind('Summary:'):]
    get = lambda pat: (lambda m: float(m.group(1)) if m else None)(re.search(pat, s))
    m = {'I': get(r'I:\s+(-?[\d.]+|-inf) LUFS'), 'TP': get(r'Peak:\s+(-?[\d.]+|-inf) dBFS'), 'LRA': get(r'LRA:\s+(-?[\d.]+) LU') or 0.0}
    if r.returncode or m['I'] is None or m['TP'] is None:
        die(f"could not measure {path}: {(r.stderr.strip().splitlines() or ['no output'])[-1]}")
    return m


def lead(path, spans):
    voice = '+'.join(f'between(t,{s:.3f},{e:.3f})' for s, e in spans)
    music = 'not(' + '+'.join(f'between(t,{s - MARGIN:.3f},{e + MARGIN:.3f})' for s, e in spans) + ')'
    iv, im = measure(path, voice)['I'], measure(path, music)['I']
    return iv, im, iv - im


def render(src, out, af, keep_rate):
    """Render beside OUT under a hidden temp name and return it; on failure remove it (no 0-byte outputs)."""
    ext = os.path.splitext(out)[1].lower()
    if ext == '.wav':
        args = ['-vn', '-map', '0:a:0', '-c:a', 'pcm_s16le'] + ([] if keep_rate else ['-ar', '48000'])
    elif ext == '.m4a':
        args = ['-vn', '-map', '0:a:0'] + AAC
    elif ext in ('.mp4', '.mov', '.mkv', '.m4v'):
        args = ['-map', '0:v?', '-map', '0:a:0', '-c:v', 'copy'] + AAC
    else:
        die(f'unsupported output type {ext or "(none)"}: use .wav, .m4a, .mp4, .mov, .mkv or .m4v')
    d, base = os.path.split(os.path.abspath(out))
    os.makedirs(d, exist_ok=True)
    tmp = os.path.join(d, '.{}.part{}'.format(*os.path.splitext(base)))
    r = subprocess.run([FF, '-hide_banner', '-loglevel', 'error', '-y', '-i', src, '-af', af] + args + [tmp], capture_output=True, text=True)
    if r.returncode or not os.path.exists(tmp) or os.path.getsize(tmp) == 0:
        os.path.exists(tmp) and os.remove(tmp)
        die(f'ffmpeg failed on {src}: {r.stderr.strip()[-300:]}')
    return tmp


def cmd_measure(o, spans):
    for f in o.files:
        m = measure(f)
        bed = f"  ->  bed gain for the mix: volume={o.narration - m['I'] + o.bed_base:.2f}dB" if o.bed_base is not None else ''
        print(f'{f}: {fmt(m)}{bed}')
        if spans:
            print('   in narration spans {:.1f} LUFS, music-only {:.1f} LUFS, voice lead {:.1f} LU'.format(*lead(f, spans)))


def cmd_gain(o):
    outs = [os.path.join(o.out_dir, os.path.basename(f)) for f in o.files]
    [die(f'{out} exists: new versions get new names, never overwrite') for out in outs if os.path.exists(out)]
    ms = [measure(f) for f in o.files]
    [die(f'{f} is silent') for f, m in zip(o.files, ms) if m['I'] <= -69.9]
    target = math.floor(min([o.target] + [m['I'] + o.ceiling - m['TP'] for m in ms]) * 10) / 10
    print(f'common target {target:.1f} LUFS (cap {o.target}, ceiling {o.ceiling} dBTP), one linear gain per file')
    bad = 0
    for f, out, m in zip(o.files, outs, ms):
        tmp = render(f, out, f"volume={target - m['I']:.2f}dB", True)
        a = measure(tmp)
        os.replace(tmp, out)
        bad += abs(a['I'] - target) > 0.5
        print(f"{'FAIL' if abs(a['I'] - target) > 0.5 else 'ok  '} {out}: {m['I']:.1f} -> {a['I']:.1f} LUFS, "
              f"TP {m['TP']:.1f} -> {a['TP']:.1f} dBTP, gain {target - m['I']:+.2f} dB")
    sys.exit(1 if bad else 0)


def cmd_master(o, spans):
    os.path.exists(o.out) and die(f'{o.out} exists: a new master is a new version (-v2, -v3)')
    # A lossy (AAC) output encodes above the limited waveform: measured here, a WAV limited to -1.8 dBTP came
    # back 0.0-0.2 dB higher at 256k AAC on voice-and-bed material and up to 1.1 dB higher on square-edged
    # transients. So the limiter aims lower by --encode-headroom; a .wav output needs none. The re-measure
    # below is the gate: the headroom only buys a first-try pass.
    lossy = os.path.splitext(o.out)[1].lower() != '.wav'
    headroom = max(0.0, o.encode_headroom) if lossy else 0.0
    ceiling = o.ceiling - headroom
    m0 = measure(o.inp)
    g = o.target - m0['I']
    limited = m0['TP'] + g > ceiling
    af = f'volume={g:.2f}dB' + (f',aresample=192000,alimiter=limit={10 ** ((ceiling - 0.3) / 20):.5f}'
                                ':attack=5:release=50:level=disabled:latency=1,aresample=48000' if limited else '')
    tmp = render(o.inp, o.out, af, False)
    m1 = measure(tmp)
    took = m0['TP'] + g - m1['TP'] if limited else 0.0
    print(f"in:   {fmt(m0)}\nout:  {fmt(m1)}  (target {o.target} LUFS, ceiling {o.ceiling} dBTP"
          + (f', working ceiling {ceiling:.1f} with {headroom:.1f} dB kept for the encode' if headroom else '')
          + f")\ngain {g:+.2f} dB; "
          + (f'true-peak limiter took {took:.1f} dB off the peaks' if limited else 'no limiter needed'))
    fails = [f"true peak {m1['TP']:.2f} dBTP is over the {o.ceiling} ceiling"] if m1['TP'] > o.ceiling else []
    if fails and lossy:  # an encode overshoot: name the headroom to try next (a lower bound, not a solution)
        fails[0] += (f", so master again with at least --encode-headroom {headroom + m1['TP'] - o.ceiling + 0.1:.1f}"
                     ' (the overshoot is not linear in the headroom: if it still fails, raise it again)')
    fails += [f"loudness {m1['I']:.1f} LUFS is more than 0.5 LU from {o.target}"] if abs(m1['I'] - o.target) > 0.5 else []
    took > 6 and print('WARN: the limiter took more than 6 dB: rebalance the mix (bring the loudest element down) instead')
    if spans:
        b, a = lead(o.inp, spans)[2], lead(tmp, spans)[2]
        print(f'voice lead over music-only stretches: {b:.1f} LU before, {a:.1f} LU after')
        fails += [f'the voice lead moved {a - b:+.1f} LU (limit 1 LU)'] if abs(a - b) > 1 else []
    if not fails:
        os.replace(tmp, o.out)
        return print(f'PASS: wrote {o.out}')
    stem, ext = os.path.splitext(o.out)
    kept = next(k for k in [f'{stem}.FAILED{ext}'] + [f'{stem}.FAILED-{n}{ext}' for n in range(2, 999)] if not os.path.exists(k))
    os.replace(tmp, kept)
    die('FAIL: ' + '; '.join(fails) + f'\nkept for inspection as {kept} (move it to alt/)', 1)


def main():
    p = argparse.ArgumentParser(prog=f'python3 {os.path.abspath(__file__)}', description='Measure, match and master loudness.')
    sub = p.add_subparsers(dest='mode', required=True)
    for name in ('measure', 'gain', 'master'):
        s = sub.add_parser(name)
        (s.add_argument('inp', metavar='IN'), s.add_argument('out', metavar='OUT')) if name == 'master' else s.add_argument('files', nargs='+', metavar='FILE')
        if name == 'gain':
            s.add_argument('--out-dir', required=True)
        else:
            g = s.add_mutually_exclusive_group()
            g.add_argument('--spans', help='narration spans: start-end seconds, comma-separated')
            g.add_argument('--spans-file', help='a file with one narration span per line')
        if name == 'measure':
            s.add_argument('--bed-base', type=float, help='dB the bed sits under the narration level (e.g. -12)')
            s.add_argument('--narration', type=float, default=-16.0, help="the narration takes' loudness (default -16)")
        else:
            s.add_argument('--target', type=float, default=-14.0 if name == 'master' else -16.0)
            s.add_argument('--ceiling', type=float, default=-1.5)
        if name == 'master':
            s.add_argument('--encode-headroom', type=float, default=0.5,
                           help='dB kept under the ceiling for a lossy (AAC) output; ignored for .wav')
    o = p.parse_args()
    try:
        spans = read_spans(o.spans, o.spans_file) if getattr(o, 'spans', None) or getattr(o, 'spans_file', None) else None
    except (ValueError, OSError) as err:
        die(str(err))
    {'measure': lambda: cmd_measure(o, spans), 'gain': lambda: cmd_gain(o), 'master': lambda: cmd_master(o, spans)}[o.mode]()


if __name__ == '__main__':
    main()
