"""Writes fonts/*.woff2, the small copies of Inter and JetBrains Mono, and their names in fonts.css.

    uv run --with fonttools==4.69.1 --with brotli==1.2.1 python tools/build-fonts.py

Each font is cut in two. "text" has what English pages use. "more" has the accents and signs of the
other Latin languages, and a browser only asks for it when a page has one of them. Everything else is
drawn with the system's font. Weights lighter than 400 are gone. The bold end stays where it is, because
moving it rounds every shape between, and text at 600 would shift by a pixel here and there.

With the path of a system font and a weight, it prints how to give that font the measures of ours:

    ... python tools/build-fonts.py inter 400 /usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf
"""

import hashlib
import io
import pathlib
import re
import sys

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = pathlib.Path(__file__).parent.parent
SOURCE = ROOT / "node_modules/@fontsource-variable"
TEXT = {
    *range(0x20, 0x7F),
    *map(ord, "\u00a0°±·×–—‘’“”•…€↑↓−"),
}
# Kerning, even digits, accents, and Inter's own spacing of arrows and times. No fractions.
INTER = ["calt", "ccmp", "kern", "locl", "mark", "mkmk", "tnum"]
# No "calt": those are code ligatures, which would change how an address or a hash reads.
MONO = ["ccmp", "locl", "mark"]


def cut(source: pathlib.Path, features: list[str], more: bool) -> bytes:
    whole = TTFont(source, recalcTimestamp=False)
    # A browser sizes an empty text field by these, so they stay as they were for the whole font.
    kept = {
        ("OS/2", "xAvgCharWidth"),
        ("hhea", "advanceWidthMax"),
        ("head", "xMin"),
        ("head", "xMax"),
    }
    metrics = {(table, name): getattr(whole[table], name) for table, name in kept}
    font = instancer.instantiateVariableFont(whole, {"wght": (400, None)})
    plain = io.BytesIO()
    font.flavor = None
    font.save(plain)
    font = TTFont(plain, recalcBBoxes=False, recalcTimestamp=False)
    every = set(font.getBestCmap())
    options = subset.Options(layout_features=features, hinting=False, notdef_outline=True)
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=every - TEXT if more else every & TEXT)
    subsetter.subset(font)
    for (table, name), value in metrics.items():
        setattr(font[table], name, value)
    font.flavor = "woff2"
    out = io.BytesIO()
    font.save(out)
    return out.getvalue()


# Words as they are on a dashboard. How wide a font runs depends on the letters.
SAMPLE = (
    "The quick look at every item shows what failed, what is up and when it was last checked. Sort by"
    " name, size or status. 0123456789 example/tools 12 min ago 4.2 GB Settings Activity Overview"
    " Save changes Delete"
)


def measures(path: pathlib.Path, weight: int) -> tuple[float, float, float]:
    """How wide the sample runs, and how far the font reaches up and down, as shares of its size."""
    font = TTFont(path)
    if "fvar" in font:
        axes = {axis.axisTag: axis.defaultValue for axis in font["fvar"].axes} | {"wght": weight}
        font = instancer.instantiateVariableFont(font, axes)
    size, names, widths = font["head"].unitsPerEm, font.getBestCmap(), font["hmtx"]
    wide = sum(widths[names[ord(letter)]][0] for letter in SAMPLE) / len(SAMPLE)
    return wide / size, font["hhea"].ascent / size, -font["hhea"].descent / size


def adjust(ours: pathlib.Path, weight: int, theirs: pathlib.Path) -> str:
    (wide, up, down), (other, _, _) = measures(ours, weight), measures(theirs, weight)
    scale = wide / other
    return (
        f"size-adjust: {scale:.1%}; ascent-override: {up / scale:.1%};"
        f" descent-override: {down / scale:.1%}; line-gap-override: 0%;"
    )


def ranges(source: pathlib.Path, more: bool) -> str:
    every = set(TTFont(source).getBestCmap()) - {0, 0xFEFF}
    points = sorted(every - TEXT if more else every & TEXT)
    runs: list[list[int]] = []
    for point in points:
        if runs and point == runs[-1][1] + 1:
            runs[-1][1] = point
        else:
            runs.append([point, point])
    return ", ".join(f"U+{a:X}" if a == b else f"U+{a:X}-{b:X}" for a, b in runs)


if len(sys.argv) == 4:
    name, weight, path = sys.argv[1:]
    ours = SOURCE / name / f"files/{name}-latin-wght-normal.woff2"
    print(adjust(ours, int(weight), pathlib.Path(path)))
    sys.exit()

for name, features in (("inter", INTER), ("jetbrains-mono", MONO)):
    source = SOURCE / name / f"files/{name}-latin-wght-normal.woff2"
    for part in ("text", "more"):
        data = cut(source, features, part == "more")
        # A server may keep a file for a year, so a font that changes gets another name.
        file = f"{name}-{part}-{hashlib.sha256(data).hexdigest()[:8]}.woff2"
        for old in (ROOT / "fonts").glob(f"{name}-{part}*.woff2"):
            old.unlink()
        (ROOT / "fonts" / file).write_bytes(data)
        styles = ROOT / "fonts.css"
        styles.write_text(re.sub(rf"{name}-{part}[\w-]*\.woff2", file, styles.read_text()))
        print(f"{file} {len(data)} B\n  unicode-range: {ranges(source, part == 'more')};")
