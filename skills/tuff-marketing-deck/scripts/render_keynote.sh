#!/bin/zsh
# Render a .pptx through Keynote (macOS, no LibreOffice needed) to a PDF, PNG pages and 3x3 review grids.
#   [DPI=110] zsh render_keynote.sh <deck.pptx> <prefix>   -> <prefix>.pdf, <prefix>-p-NN.png, <prefix>-review-N.png
# Keynote is not PowerPoint: it is a good check for overflow, overlap and box mirroring, but NOT for RTL paragraph
# direction (Keynote ignores rtl="1") or PowerPoint-only font fallback. postpass.mjs checks those in the XML.
# Leaves Keynote running if it was already open. Needs pdftoppm (poppler) and Pillow.
setopt null_glob
[ -f "$1" ] && [ -n "$2" ] || { echo "usage: zsh render_keynote.sh <deck.pptx> <prefix>" >&2; exit 2; }
P=${1:A}; O=$PWD/$2.pdf; rm -f "$O" $2-p-*.png $2-review-*.png
WAS=$(pgrep -x Keynote >/dev/null && echo yes || echo no)
perl -e 'alarm 240; exec @ARGV' osascript -e "tell application \"Keynote\"
set d to open POSIX file \"$P\"
delay 3
export d to POSIX file \"$O\" as PDF
close d saving no
end tell" >/dev/null 2>&1
[ "$WAS" = no ] && osascript -e 'tell application "Keynote" to quit' 2>/dev/null
[ -f "$O" ] || { echo "Keynote export failed (is Keynote installed, and allowed to be controlled?)" >&2; exit 1; }
pdftoppm -png -r ${DPI:-110} "$O" $2-p   # 110 dpi: enough to judge Arabic letter joining and 10 pt source lines
${PY:-python3} - "$2" <<'PY'
import sys, glob
from PIL import Image
pre = sys.argv[1]; fs = sorted(glob.glob(f'{pre}-p-*.png'))   # full-size pages stay on disk for close checks
ims = [Image.open(f) for f in fs]; ims = [im.resize((800, round(im.height * 800 / im.width))) for im in ims]; w, h = ims[0].size
for part in range(0, len(ims), 9):
    ch = ims[part:part + 9]; rows = (len(ch) + 2) // 3
    S = Image.new('RGB', (3 * w + 40, rows * h + (rows + 1) * 10), (60, 60, 60))
    for i, im in enumerate(ch): S.paste(im, (10 + (i % 3) * (w + 10), 10 + (i // 3) * (h + 10)))
    S.save(f'{pre}-review-{part // 9 + 1}.png')
print(pre, len(ims), 'pages ->', f'{pre}-review-*.png')
PY
