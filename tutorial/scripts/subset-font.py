#!/usr/bin/env python3
"""Build the self-hosted WOFF2 subset for the tutorial desktop shell.

The glyph set comes from the checked-in Waybar config (every format icon)
plus the runtime glyphs referenced by tutorial/src/desktop/runtime.ts.
Run with:

  uv run --with fonttools --with brotli python tutorial/scripts/subset-font.py
"""

from __future__ import annotations

import json
import re
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[2]
SRC_DIR = ROOT / "tutorial" / "src" / "assets" / "fonts"
FONT_DIR = Path("/usr/share/fonts/TTF")
FONTS = {
    "JetBrainsMonoNerdFontMono-Regular.subset.woff2": "JetBrainsMonoNerdFont-Regular.ttf",
    "JetBrainsMonoNerdFontMono-Bold.subset.woff2": "JetBrainsMonoNerdFont-Bold.ttf",
}
EXTRA_SOURCE = ROOT / "tutorial" / "src" / "desktop" / "runtime.ts"


def collect_codepoints() -> set[int]:
    points: set[int] = set(range(0x20, 0x7F)) | {0xB0}
    config = json.loads((ROOT / "etc" / ".config" / "waybar" / "config").read_text())

    def walk(value: object) -> None:
        if isinstance(value, str):
            points.update(ord(ch) for ch in value if ord(ch) > 0x7F)
        elif isinstance(value, list):
            for item in value:
                walk(item)
        elif isinstance(value, dict):
            for item in value.values():
                walk(item)

    walk(config)

    source = EXTRA_SOURCE.read_text()
    points.update(ord(ch) for ch in source if ord(ch) > 0x7F)
    for match in re.finditer(r"\\u\{([0-9a-fA-F]+)\}|\\u([0-9a-fA-F]{4})", source):
        points.add(int(match.group(1) or match.group(2), 16))
    return points


def build_subset(source: Path, target: Path, codepoints: set[int]) -> None:
    font = TTFont(source)
    cmap = font.getBestCmap()
    missing = sorted(cp for cp in codepoints if cp not in cmap)
    if missing:
        raise SystemExit(
            f"{source.name} is missing glyphs: {', '.join(f'U+{cp:04X}' for cp in missing)}"
        )

    options = subset.Options()
    options.flavor = "woff2"
    options.name_IDs = ["*"]
    options.name_languages = ["*"]
    options.notdef_outline = True
    subsetter = subset.Subsetter(options=options)
    subsetter.populate(unicodes=sorted(codepoints))
    subsetter.subset(font)
    font.flavor = "woff2"
    font.save(target)


def main() -> None:
    points = collect_codepoints()
    SRC_DIR.mkdir(parents=True, exist_ok=True)
    for target_name, source_name in FONTS.items():
        source = FONT_DIR / source_name
        target = SRC_DIR / target_name
        build_subset(source, target, points)
        print(f"{target.relative_to(ROOT)}: {target.stat().st_size} bytes")
    print(f"{len(points)} codepoints, {len(FONTS)} faces")


if __name__ == "__main__":
    main()
