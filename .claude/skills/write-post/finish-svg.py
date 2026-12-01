# Finishes an Excalidraw "Copy to clipboard as SVG" export for the site.
#
#   python3 -I finish-svg.py <excalifont.woff2> <in.svg> <out.svg>
#
# Drops the white background rect (the sketch must be transparent to invert in
# the dark theme) and embeds the Excalifont Latin subset, so the hand-drawn text
# renders on the site without loading anything.
import base64
import re
import sys

font, src, out = sys.argv[1:]
svg = open(src).read()
b64 = base64.b64encode(open(font, "rb").read()).decode()
style = (
    '<style class="style-fonts">@font-face { font-family: Excalifont; '
    f"src: url(data:font/woff2;base64,{b64}); }}</style>"
)
svg = re.sub(r'<style class="style-fonts">.*?</style>', style, svg, flags=re.S)
svg = re.sub(
    r'<rect x="0" y="0" width="[\d.]+" height="[\d.]+" fill="#ffffff"></rect>',
    "",
    svg,
    count=1,
)
open(out, "w").write(svg)
print(f"{out}: {len(svg)} bytes")
