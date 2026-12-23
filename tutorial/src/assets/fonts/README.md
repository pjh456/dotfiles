# Bundled Nerd Font subset

`JetBrainsMonoNerdFontMono-Regular.subset.woff2` and
`JetBrainsMonoNerdFontMono-Bold.subset.woff2` are WOFF2 subsets of
JetBrains Mono Nerd Font (Nerd Fonts 3.5.1, OFL-1.1; see `OFL.txt`) covering
only the glyphs used by the Waybar config, the desktop runtime outputs and
the page's plain ASCII text.

The subset is generated locally; no CDN or runtime font fetch is involved:

```sh
uv run --with fonttools --with brotli python tutorial/scripts/subset-font.py
```

The `@font-face` rules use the family name `JetBrainsMono Nerd Font` so the
verbatim Waybar and SwayNC stylesheets resolve to these bundled files.
