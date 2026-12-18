#!/usr/bin/env python3
"""Check that translated deck strings have exactly the shape of the source, and list strings that grew.

usage: python3 shape_check.py strings/en.json strings/ru.json [strings/ar.json ...] [--grow 15] [--skip notes,alt]

- Shape: same keys in the same order, same array lengths, same value types, at every level. Any mismatch fails
  (exit 1), because the builder indexes arrays by position and a missing item silently shifts every slide after it.
- Growth: lists slide strings more than --grow percent longer than the source, in characters. Keys whose last part
  starts with a --skip prefix (default: notes, alt) are speaker notes and alt text, which may run long.
  Strings empty in the source but set in a translation (a language-only caption) are listed as "only here".
  Skipping matches the key's last part by prefix: name keys notesX / altX, not imageAlt.
  Characters are a rough proxy; Arabic is usually narrower per character, CJK wider. Render and look anyway.
"""
import json, sys

def walk(a, b, path, errs, grown, grow, skip):
    if type(a) is not type(b):
        errs.append(f'{path}: type {type(a).__name__} vs {type(b).__name__}'); return
    if isinstance(a, dict):
        if list(a) != list(b):
            errs.append(f'{path}: keys differ: missing {sorted(set(a) - set(b))}, extra {sorted(set(b) - set(a))}' if set(a) != set(b) else f'{path}: key order differs')
        for k in a:
            if k in b: walk(a[k], b[k], f'{path}.{k}' if path else k, errs, grown, grow, skip)
    elif isinstance(a, list):
        if len(a) != len(b): errs.append(f'{path}: {len(a)} items vs {len(b)}')
        for i, (x, y) in enumerate(zip(a, b)): walk(x, y, f'{path}[{i}]', errs, grown, grow, skip)
    elif isinstance(a, str):
        last = path.split('.')[-1].split('[')[0]
        if not a and b:
            grown.append((10**6, path, a, b)); return   # language-only string: empty in the source, set here
        if a and not any(last.startswith(s) for s in skip) and len(b) > len(a) * (1 + grow / 100):
            grown.append((round(100 * (len(b) / len(a) - 1)), path, a, b))

if __name__ == '__main__':
    import argparse
    ap = argparse.ArgumentParser(description='Compare translated deck strings against the source.')
    ap.add_argument('source'); ap.add_argument('others', nargs='+')
    ap.add_argument('--grow', type=float, default=15); ap.add_argument('--skip', default='notes,alt')
    a = ap.parse_args(); skip = tuple(x for x in a.skip.split(',') if x)
    src = json.load(open(a.source)); failed = False
    for other in a.others:
        errs, grown = [], []
        walk(src, json.load(open(other)), '', errs, grown, a.grow, skip)
        print(f'== {other}: {"SHAPE OK" if not errs else f"{len(errs)} SHAPE ERROR(S)"}')
        for e in errs: print('  ', e)
        for pct, path, x, y in sorted(grown, reverse=True):
            print(f'   only here  {path}: {y!r}' if pct == 10**6 else f'   +{pct}%  {path}: {x!r} -> {y!r}')
        failed |= bool(errs)
    sys.exit(1 if failed else 0)
