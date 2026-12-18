#!/usr/bin/env python3
"""Rows file for the film from a script spec (tuff-marketing-script's row format) and the narration manifest.

Reads every line starting `| **R<id>** m:ss-m:ss | "narration" [n] | `card` · `card` | picture |` (code fences
skipped). Rows run back to back on the spec's times: the spec's length is the row's visual minimum.
  voStartSec   --vo-start (0.15 s) for a row with narration, 0 for a silent row
  overrides    {"R7": 0.5, "R3": -0.5}: seconds moved between rows; they must sum to 0, so the runtime holds
  clip fit     with --manifest, every row needs durationSec >= voStartSec + clip + --tail (0.85 s). A row that
               doesn't fit FAILS (rebalance with overrides, or ask the script owner for a trim), unless --fit:
               then the row grows to max(spec length, ceil(voStartSec + clip + tail)) and the runtime grows.
Never speed up a clip to make it fit.

Usage: python3 rows.py <spec.md> src/script/rows.<cut>.json [--manifest public/narration/<cut>/manifest.json]
       [--overrides overrides.<cut>.json] [--fit] [--fps 60] [--vo-start 0.15] [--tail 0.85]
Writes {"cut", "fps", "totalSec", "rows": [{id, startSec, durationSec, specDurationSec, startFrame, durationFrames,
voStartSec, vo, words, cards, visuals, clipSec}]}. Frames add up exactly: totalSec * fps = video frames.
Exit 1 on a row that doesn't fit or bad overrides, 2 on bad input.
"""
import argparse, json, math, os, re, sys

SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹'
HEAD = re.compile(r'^\*\*(R[\w.-]*)\*\*\s+([\d:.]+)\s*[-–]\s*([\d:.]+)')


def sec(t):
    v = 0.0
    for p in t.strip().split(':'):
        v = v * 60 + float(p)
    return v


def words(s):
    return len([w for w in s.split() if re.search(r'[^\W_]', w)])  # a token with a letter or digit


def parse(path):
    rows, fence = [], False
    for n, line in enumerate(open(path, encoding='utf-8'), 1):
        if re.match(r'^\s*(```|~~~)', line):
            fence = not fence
        if fence or not line.startswith('| **R'):
            continue
        cells = [c.strip() for c in line.rstrip('\n').split('|')[1:-1]]
        head = HEAD.match(cells[0]) if cells else None
        if not head or len(cells) < 3:
            sys.exit('%s:%d: row is not "| **Rn** m:ss-m:ss | narration | cards | picture |"' % (path, n))
        vo = re.sub(r'\[\d+\]\s*$', '', cells[1]).strip()
        vo = re.sub('[%s]' % SUP, '', vo.strip('"“”«»„')) if re.match(r'^["“«„]', vo) else ''
        cards = [re.sub('[%s*]' % SUP, '', c).strip() for c in re.findall(r'`([^`]+)`', cells[2])]
        rows.append({'id': head.group(1), 'specStart': sec(head.group(2)), 'specDurationSec': round(sec(head.group(3)) - sec(head.group(2)), 3),
                     'vo': vo, 'words': words(vo), 'cards': cards, 'visuals': cells[3] if len(cells) > 3 else ''})
    return rows


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('spec')
    ap.add_argument('out')
    ap.add_argument('--manifest')
    ap.add_argument('--overrides')
    ap.add_argument('--fit', action='store_true')
    ap.add_argument('--fps', type=float, default=60)
    ap.add_argument('--vo-start', type=float, default=0.15)
    ap.add_argument('--tail', type=float, default=0.85)
    a = ap.parse_args()
    if not os.path.isfile(a.spec):
        print('no such spec: ' + a.spec, file=sys.stderr)
        sys.exit(2)
    rows = parse(a.spec)
    if not rows:
        sys.exit('no rows found in %s' % a.spec)
    ids = [r['id'] for r in rows]
    if len(set(ids)) != len(ids):
        sys.exit('duplicate row ids: %s' % sorted({i for i in ids if ids.count(i) > 1}))
    clips = json.load(open(a.manifest))['rows'] if a.manifest else {}
    over = json.load(open(a.overrides)) if a.overrides else {}
    fails = []
    if abs(sum(over.values())) > 1e-6:
        fails.append('overrides sum to %+.3f s, not 0' % sum(over.values()))
    fails += ['override for unknown row %s' % k for k in over if k not in ids]
    t = 0.0
    for r in rows:
        r['voStartSec'] = a.vo_start if r['vo'] else 0.0
        dur = r['specDurationSec'] + over.get(r['id'], 0.0)
        clip = clips.get(r['id'], {}).get('durationSec')
        if r['vo'] and a.manifest and clip is None:
            fails.append('%s: narrated, but no take in the manifest' % r['id'])
        if clip is not None:
            need = r['voStartSec'] + clip + a.tail
            if need > dur + 1e-6:
                if a.fit:
                    print('fit       %s grows %.2f -> %d s (clip %.2f s)' % (r['id'], dur, math.ceil(need), clip))
                    dur = float(math.ceil(need))
                else:
                    fails.append('%s: clip %.2f s needs %.2f s, the row has %.2f s' % (r['id'], clip, need, dur))
        r['clipSec'] = clip
        f0, f1 = int(round(t * a.fps)), int(round((t + dur) * a.fps))
        r.update(startSec=round(f0 / a.fps, 4), durationSec=round((f1 - f0) / a.fps, 4), startFrame=f0, durationFrames=f1 - f0)
        t += dur
        del r['specStart']
    total = round(round(t * a.fps) / a.fps, 4)
    keys = ['id', 'startSec', 'durationSec', 'specDurationSec', 'startFrame', 'durationFrames', 'voStartSec', 'vo', 'words', 'cards', 'visuals', 'clipSec']
    out = {'cut': os.path.splitext(os.path.basename(a.out))[0].replace('rows.', ''), 'fps': a.fps, 'totalSec': total,
           'rows': [{k: r[k] for k in keys} for r in rows]}
    if fails:
        print('FAIL rows (%d), nothing written:\n- %s' % (len(fails), '\n- '.join(fails)))
        sys.exit(1)
    with open(a.out, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
        f.write('\n')
    spec_total = sum(r['specDurationSec'] for r in rows)
    print('%s: %d rows, %.3f s (%d frames at %g fps); spec runtime %.3f s' % (a.out, len(rows), total, round(total * a.fps), a.fps, spec_total))


if __name__ == '__main__':
    main()
