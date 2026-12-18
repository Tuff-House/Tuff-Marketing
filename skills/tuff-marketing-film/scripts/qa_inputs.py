#!/usr/bin/env python3
"""QA inputs from the rows file and the narration manifest, so no expected time is ever typed by hand:

  spans.json      one span per row for check_render.py: {"from", "to", "kind", "label"[, "black"]}
  clips.json      one entry per narrated row for vo_sync.py: {"id", "wav", "at" = startSec + voStartSec}
  mix-spans.json  for master.py --spans: "voice" = each clip's place; "music" = every gap of 1.5 s or more
                  between voices (silent rows, long holds)

Span kinds (qa/span-kinds.json), per row id; a row not listed is "ui", the strictest:
  {"R1": "type", "R4": "ui", "R9": "hold", "R10": "end", "R7": {"kind": "hold", "black": true}}
  ui = an app screen is the subject; type = kinetic type or number cards; hold = a hold the script designs;
  end = the end card (exempt from the freeze gate); black = a designed dark frame.

Usage: python3 qa_inputs.py src/script/rows.<cut>.json public/narration/<cut>/manifest.json out-dev/qa-<cut>
       [--kinds qa/span-kinds.json] [--public public]
"""
import argparse, json, os, sys

KINDS = ('ui', 'type', 'hold', 'end')


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('rows')
    ap.add_argument('manifest')
    ap.add_argument('outdir')
    ap.add_argument('--kinds')
    ap.add_argument('--public', default='public')
    a = ap.parse_args()
    for p in (a.rows, a.manifest) + ((a.kinds,) if a.kinds else ()):
        if not os.path.isfile(p):
            print('no such file: %s (no rows file means no expected times: STOP)' % p, file=sys.stderr)
            sys.exit(2)
    rows = json.load(open(a.rows, encoding='utf-8'))['rows']
    clips = json.load(open(a.manifest))['rows']
    kinds = json.load(open(a.kinds)) if a.kinds else {}
    unknown = [k for k in kinds if k not in {r['id'] for r in rows}]
    if unknown:
        sys.exit('span kinds name rows that are not in the rows file: %s' % ', '.join(unknown))
    spans = []
    for r in rows:
        k = kinds.get(r['id'], 'ui')
        k = k if isinstance(k, dict) else {'kind': k}
        if k.get('kind') not in KINDS:
            sys.exit('%s: kind must be one of %s' % (r['id'], ', '.join(KINDS)))
        sp = {'from': r['startSec'], 'to': round(r['startSec'] + r['durationSec'], 4), 'kind': k['kind'], 'label': r['id']}
        if k.get('black'):
            sp['black'] = True
        spans.append(sp)
    voiced = [r for r in rows if r['id'] in clips]
    missing = [r['id'] for r in rows if r.get('vo') and r['id'] not in clips]
    cl = [{'id': r['id'], 'wav': os.path.join(a.public, clips[r['id']]['file']).replace(os.sep, '/'),
           'at': round(r['startSec'] + r['voStartSec'], 4)} for r in voiced]
    voice = [(c['at'], round(c['at'] + clips[c['id']]['durationSec'], 4)) for c in cl]
    end = rows[-1]['startSec'] + rows[-1]['durationSec']
    edges = [0.0] + [x for v in voice for x in v] + [end]
    music = [(edges[i], edges[i + 1]) for i in range(0, len(edges), 2) if edges[i + 1] - edges[i] >= 1.5]
    mix = [{'from': s, 'to': e, 'kind': 'voice'} for s, e in voice] + [{'from': s, 'to': e, 'kind': 'music'} for s, e in music]
    os.makedirs(a.outdir, exist_ok=True)
    for name, data in (('spans.json', spans), ('clips.json', cl), ('mix-spans.json', mix)):
        with open(os.path.join(a.outdir, name), 'w') as f:
            json.dump(data, f, indent=1)
    print('%s: %d spans, %d clips, %d voice + %d music mix spans' % (a.outdir, len(spans), len(cl), len(voice), len(music)))
    if missing:
        print('WARN narrated rows with no take in the manifest: ' + ', '.join(missing))


if __name__ == '__main__':
    main()
