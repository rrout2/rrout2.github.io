"""Package the homepage as a single response for GitHub Pages."""

from base64 import b64encode
from pathlib import Path
from shutil import copytree


source = Path(__file__).parent / "site"
output = source.parent / "build"


def inline(text, marker, replacement):
    if text.count(marker) != 1:
        raise ValueError(f"Expected exactly one reference to {marker}")
    return text.replace(marker, replacement)


page = (source / "index.html").read_text()
styles = (source / "style.css").read_text()
script = (source / "sutro.js").read_text()
icon = b64encode((source / "favicon.svg").read_bytes()).decode("ascii")
page = inline(page, "favicon.svg", f"data:image/svg+xml;base64,{icon}")
for image in ("day.png", "night.png"):
    data = b64encode((source / image).read_bytes()).decode("ascii")
    script = inline(script, image, f"data:image/png;base64,{data}")

page = inline(page, '<link rel="stylesheet" href="style.css">', f"<style>{styles}</style>")
# Inline scripts don't honor defer. Run only after the canvas exists.
page = inline(page, '<script defer src="sutro.js"></script>', "")
page = inline(page, "</body>", f"<script>{script}</script></body>")

copytree(source, output, dirs_exist_ok=True)
(output / "index.html").write_text(page)
