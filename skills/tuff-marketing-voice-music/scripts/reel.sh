#!/usr/bin/env bash
# Join audition options into one reel with a silence between them, and print where each option starts.
#
# Usage: bash reel.sh <out.wav> <A.wav> <B.wav> [<C.wav> ...]     (GAP=1.2 seconds by default)
#   bash reel.sh rounds/brewline-cast-r1-voices-ABC.wav a.wav b.wav c.wav
#
# Match the options' loudness BEFORE joining (loudness.py gain): this script only resamples to 48 kHz stereo
# 16-bit and concatenates; it never changes levels. Creates the output folder; refuses to overwrite <out>.
# The start-time table is printed only after the reel is written.
set -euo pipefail
FF="${FFMPEG:-ffmpeg}"
GAP="${GAP:-1.2}"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
usage="usage: bash $HERE/reel.sh <out.wav> <A.wav> <B.wav> [...]"
out="${1:?$usage}"; shift
[ "$#" -ge 2 ] || { echo "need at least two options. $usage" >&2; exit 2; }
[ -e "$out" ] && { echo "$out exists: each round gets a new name" >&2; exit 1; }

dur() { { "$FF" -hide_banner -i "$1" 2>&1 || true; } | sed -n 's/.*Duration: \([0-9]*\):\([0-9]*\):\([0-9.]*\).*/\1 \2 \3/p' \
  | awk '{ printf "%.2f", $1 * 3600 + $2 * 60 + $3 }'; }

inputs=(); graph=""; labels=""; table=""; i=0; t=0; letters=(A B C D E F G H)
for f in "$@"; do
  [ -f "$f" ] || { echo "missing: $f" >&2; exit 1; }
  d="$(dur "$f")"
  table+="$(printf '%s  starts at %6.2f s  (%s s)  %s' "${letters[$i]:-$i}" "$t" "$d" "$f")"$'\n'
  pad=""; [ "$i" -lt $(($# - 1)) ] && pad=",apad=pad_dur=$GAP"
  inputs+=(-i "$f")
  graph+="[$i:a]aresample=48000,aformat=sample_fmts=s16:channel_layouts=stereo$pad[a$i];"
  labels+="[a$i]"
  t="$(awk -v t="$t" -v d="$d" -v g="$GAP" 'BEGIN { printf "%.2f", t + d + g }')"
  i=$((i + 1))
done
mkdir -p "$(dirname "$out")"
if ! "$FF" -hide_banner -loglevel error -n "${inputs[@]}" -filter_complex "${graph}${labels}concat=n=$i:v=0:a=1[out]" \
  -map "[out]" -c:a pcm_s16le "$out"; then
  [ -f "$out" ] && [ ! -s "$out" ] && rm -f "$out"  # never leave a 0-byte reel
  echo "ffmpeg failed: no reel written" >&2; exit 1
fi
printf '%s' "$table"
echo "wrote $out ($(dur "$out") s). Hand it over as the hub's shared rules say; do not play it yourself."
