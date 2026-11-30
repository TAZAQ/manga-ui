# Theming

Every colour and size is a CSS variable with the `--m-` prefix. Defaults are declared with `:where(:root)`, so any value you set on `:root` wins without `!important`.

```css
:root {
  --m-acc: #00c2a8;      /* accent: ticks, checks, focus ring */
  --m-pri: #ffb020;      /* primary fill: toggle, slider, progress */
  --m-fx-line: #0a6b5e;  /* outline of drawn effects */
}
```

| Variable | Default | Used for |
|---|---|---|
| `--m-card` | `#ffffff` | control surfaces |
| `--m-ink` | `#1d1a4a` | text, borders, lettering ink |
| `--m-dim` | `#4f4a80` | placeholders, idle tabs |
| `--m-soft` | `#b8b3ff` | hard drop shadows |
| `--m-pri` | `#8f8df7` | fills |
| `--m-acc` | `#ff5fa8` | accents |
| `--m-track` | `#c9cbe0` | empty tracks |
| `--m-r` | `15px` | corner radius |
| `--m-bw` | `3.2px` | border width |
| `--m-sh` | `6px 7px 0 var(--m-soft)` | shadow |
| `--m-font` / `--m-font-display` | system stack / `"M Udar"`, then system | body / display type ([M Udar](/guide/font) needs `manga-vfx-ui/font.css`) |
| `--m-fx-fill` / `--m-fx-shade` / `--m-fx-line` | white / lavender / violet | two-tone effects on the canvas |

Effects read `--m-fx-*`, `--m-acc` and `--m-ink` from `<html>` at the moment they start, so a theme switch applies to the next effect.
