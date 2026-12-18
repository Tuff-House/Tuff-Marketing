#!/usr/bin/env python3
"""Print the ffmpeg volume expression that ducks a music bed under narration.

The bed stays at full level outside speech. Under each span it sits at --depth dB, ramping down over the
--attack seconds before the span and back up over the --release seconds after it. Use the printed text as
volume='<expression>':eval=frame (keep the single quotes: they protect its commas inside a filter graph).

Usage:
  python3 duck.py --spans 2.0-6.54,12.0-16.13 [--depth -7] [--attack 0.5] [--release 0.7]
  python3 duck.py --spans-file spans.txt          (one span per line: "start end" or "start-end", # comments)

Spans are narration on the film's timeline: slot start + voice offset, to that + the take's duration.
A second voice (an in-film character or a demo voice) gets its own run at --depth -10.
"""
import argparse, os, re, sys

SPAN = re.compile(r'(\d+(?:\.\d+)?)\s*(?:-|\s)\s*(\d+(?:\.\d+)?)')


def parse_spans(text):
    """'2.0-6.54,12-16.13', or lines of 'start end' / 'start-end' with # comments -> sorted [(start, end)]."""
    spans = []
    for part in re.split(r'[,;\n]+', re.sub(r'#[^\n]*', '', text)):
        part = part.strip()
        if not part:
            continue
        m = SPAN.fullmatch(part)
        if not m or float(m[2]) <= float(m[1]):
            raise ValueError(f'bad span {part!r}: use start-end in seconds, end after start')
        spans.append((float(m[1]), float(m[2])))
    if not spans:
        raise ValueError('no spans given')
    return sorted(spans)


def read_spans(inline=None, path=None):
    if path:
        with open(path, encoding='utf-8') as f:
            return parse_spans(f.read())
    return parse_spans(inline or '')


def duck_expr(spans, depth_db=-7.0, attack=0.5, release=0.7):
    terms = [f"min(clip((t-{s - attack:.3f})/{attack},0,1),clip(({e + release:.3f}-t)/{release},0,1))" for s, e in spans]
    m = terms[0]
    for x in terms[1:]:
        m = f"max({m},{x})"
    return f"if(isnan(t),1,pow(10,{depth_db / 20:.4f}*{m}))"  # ffmpeg evaluates once at setup with t = NaN


if __name__ == '__main__':
    p = argparse.ArgumentParser(prog=f'python3 {os.path.abspath(__file__)}',
                                description='Print an ffmpeg volume expression that ducks a bed under narration spans.')
    g = p.add_mutually_exclusive_group(required=True)
    g.add_argument('--spans', help='start-end pairs in seconds, comma-separated')
    g.add_argument('--spans-file', help='a file with one span per line')
    p.add_argument('--depth', type=float, default=-7.0, help='dB under speech (default -7; -10 under a second voice)')
    p.add_argument('--attack', type=float, default=0.5, help='seconds to duck down before speech (default 0.5)')
    p.add_argument('--release', type=float, default=0.7, help='seconds to come back up after speech (default 0.7)')
    o = p.parse_args()
    if o.depth >= 0 or o.attack <= 0 or o.release <= 0:
        sys.exit('need --depth below 0 and --attack, --release above 0')
    try:
        print(duck_expr(read_spans(o.spans, o.spans_file), o.depth, o.attack, o.release))
    except (ValueError, OSError) as err:
        sys.exit(f'duck.py: {err}')
