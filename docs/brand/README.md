# Lorewyrm brand

The mark is a dragon head in profile, built from separate plates: two swept-back horns, upper and lower jaw with a
fang, slit eye, nostril and a spiked neck. Below 24 px the detailed mark turns to noise, so small sizes use a
simplified silhouette (one horn, one neck spike, eye).

Colors come from the design system: app icon and favicon are a dark `--surface` tile with a `--border` frame and
the mark in `--text`, the wordmark is `--text` with "wyrm" in `--muted`. The gradient tile (`--grad-brand`) stays as
an alternative. The font is Plus Jakarta Sans, Bold for
"Lore" and Medium for "wyrm", converted to paths.

| File | Use |
|---|---|
| `lorewyrm-mark.svg` | Detailed mark in `currentColor`, 64×64 |
| `lorewyrm-mark-small.svg` | Simplified mark for 24 px and below, `currentColor` |
| `lorewyrm-logo-dark.svg`, `lorewyrm-logo-light.svg` | Mark and wordmark for dark and light backgrounds |
| `lorewyrm-app-icon.svg` | Brand gradient tile with the white mark, 512×512 |
| `lorewyrm-app-icon-dark.svg` | Dark tile with the light mark, 512×512 |
| `lorewyrm-favicon.svg` | Dark tile with the simplified light mark |

In code, use the `Logo` component from `@dm-tool/design-system` (`full`, `mark`, `tile`). It switches to the
simplified mark at `LogoSize.Small`.

Derived files use the dark tile (`--surface` with a `--border` frame) with the mark in `--text` (#e5e9f0). The mark
fills about 72 % of the tile width, the simplified mark about 85 %.

- `src/web/public/`: `favicon.svg`, `favicon.ico` (16, 32, 48), `apple-touch-icon.png` (180, full bleed).
- `src/studio/build/`: `icon.icns` (macOS, tile at 824 of 1024 with the simplified mark at 16 and 32), `icon.ico`
  (Windows, 16 to 256), `icon.png` (1024). electron-builder picks them up from `build/`.
