#!/usr/bin/env python3
"""Narration manifest from a folder of approved takes: one entry per row, its file and its measured length.
Each length is measured by decoding the audio (samples / rate), never from a header or a word count.

Takes are named by row id: R1.wav, R6a.wav (also .mp3 .m4a .flac .aiff). Other files are listed and skipped.
"file" is written relative to --public (the folder Remotion's staticFile() reads), so the film can load it.

Usage: python3 manifest.py public/narration/<cut> public/narration/<cut>/manifest.json [--public public]
  <cut> is the script's cut key and carries the language (hero-en, hero-ru).
Writes {"cut": "<folder name>", "rows": {"R1": {"file": "narration/hero-en/R1.wav", "durationSec": 3.412}, ...}}
Needs only ffmpeg. Exit 1 if a take can't be decoded, 2 on bad input.
"""
import argparse, json, os, re, shutil, subprocess, sys

AUDIO = ('.wav', '.mp3', '.m4a', '.flac', '.aif', '.aiff')
RATE = 48000


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('takes')
    ap.add_argument('out')
    ap.add_argument('--public', default='public')
    a = ap.parse_args()
    ff = os.environ.get('FFMPEG') or shutil.which('ffmpeg')
    if not ff:
        sys.exit('ffmpeg not found: install it or set FFMPEG=/path/to/ffmpeg')
    if not os.path.isdir(a.takes):
        print('no such folder: ' + a.takes, file=sys.stderr)
        sys.exit(2)
    rows, skipped, bad = {}, [], []
    key = lambda n: [int(t) if t.isdigit() else t for t in re.split(r'(\d+)', n)]  # R2 before R10
    for name in sorted(os.listdir(a.takes), key=key):
        stem, ext = os.path.splitext(name)
        if ext.lower() not in AUDIO or not re.fullmatch(r'R[\w.-]+', stem):
            skipped.append(name)
            continue
        if stem in rows:
            bad.append('%s: two takes for one row' % name)
            continue
        path = os.path.join(a.takes, name)
        r = subprocess.run([ff, '-hide_banner', '-loglevel', 'error', '-i', path, '-vn', '-ac', '1', '-ar', str(RATE),
                            '-f', 's16le', '-'], capture_output=True)
        if r.returncode != 0 or not r.stdout:
            bad.append('%s: cannot decode (%s)' % (name, r.stderr.decode(errors='replace').strip()[-120:]))
            continue
        rel = os.path.relpath(os.path.abspath(path), os.path.abspath(a.public)).replace(os.sep, '/')
        if rel.startswith('..'):
            bad.append('%s: not inside --public %s, so the film cannot load it' % (name, a.public))
            continue
        rows[stem] = {'file': rel, 'durationSec': round(len(r.stdout) / 2 / RATE, 3)}
    for b in bad:
        print('ERROR ' + b)
    if skipped:
        print('skipped (not R<id>.<audio>): ' + ', '.join(skipped))
    if not rows:
        print('no takes found in ' + a.takes, file=sys.stderr)
        sys.exit(1)
    out = {'cut': os.path.basename(os.path.normpath(a.takes)), 'rows': rows}
    with open(a.out, 'w') as f:
        json.dump(out, f, indent=1)
        f.write('\n')
    total = sum(v['durationSec'] for v in rows.values())
    print('%s: %d takes, %.1f s of narration' % (a.out, len(rows), total))
    for k, v in rows.items():
        print('  %-6s %7.3f s  %s' % (k, v['durationSec'], v['file']))
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
