#!/usr/bin/env python3
"""Card hold check: every on-screen card stays readable for at least its read minimum.

Readable = from `settled` (the frame its last word has landed and stopped moving) to `leaves` (the frame it
starts to leave), in film seconds.
Read minimum = max(--min 3.0 s, --base 1.0 s + --per-word 0.4 s per word), plus --stat-extra 1.0 s for a stat
card (its source line is read too). Words: tokens with a letter or a digit (tuff-marketing-script's rule).

Cards file, exported from the scene timeline (time.ts filmCards), never typed in from memory:
  [{"row": "R2", "text": "Lost tickets.", "settled": 6.20, "leaves": 9.40, "stat": false}, ...]
No timeline export? Read settled/leaves off move sheets of the render (sheet.py move) and note that you did.

Usage: python3 card_holds.py cards.json [--min 3.0] [--base 1.0] [--per-word 0.4] [--stat-extra 1.0]
Exit code 1 when any card is short, 2 on bad input.
"""
import argparse, json, os, re, sys


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('cards')
    ap.add_argument('--min', type=float, default=3.0)
    ap.add_argument('--base', type=float, default=1.0)
    ap.add_argument('--per-word', type=float, default=0.4)
    ap.add_argument('--stat-extra', type=float, default=1.0)
    a = ap.parse_args()
    if not os.path.isfile(a.cards):
        print('no such file: ' + a.cards, file=sys.stderr)
        sys.exit(2)
    cards = json.load(open(a.cards, encoding='utf-8'))
    short = []
    for k in cards:
        try:
            n = len([w for w in k['text'].split() if re.search(r'[^\W_]', w)])
            need = max(a.min, a.base + a.per_word * n) + (a.stat_extra if k.get('stat') else 0.0)
            have = float(k['leaves']) - float(k['settled'])
        except (KeyError, TypeError, ValueError) as e:
            print('bad card entry %r: %s' % (k, e), file=sys.stderr)
            sys.exit(2)
        ok = have + 1e-6 >= need
        print('  %-6s %8.2f-%8.2f s  readable %5.2f s  read minimum %4.2f s (%d words%s)  %s  %s'
              % (k.get('row', '?'), k['settled'], k['leaves'], have, need, n, ', stat' if k.get('stat') else '',
                 'ok' if ok else 'SHORT', k['text']))
        if not ok:
            short.append('%s "%s": %.2f s of %.2f s' % (k.get('row', '?'), k['text'], have, need))
    print('cards: %d checked, %d short' % (len(cards), len(short)))
    if short:
        print('FAIL card_holds:\n- ' + '\n- '.join(short))
        print('Fix by holding the card longer or landing it sooner; never by cutting the settle after the voice.')
        sys.exit(1)
    print('PASS card_holds')


if __name__ == '__main__':
    main()
