---
type: concept
title: "Dashboard visual design: light panel, dark instruments"
tags: [frontend]
sources: [ground-station-dashboard-readme]
created: 2026-12-18
updated: 2026-12-18
---

# Dashboard visual design: light panel, dark instruments

The visual rules of [[ground-station-dashboard]]'s frontend, designed for a wall display read from across a room ([[ground-station-dashboard-readme]]).

## Palette

All colours live in `frontend/css/tokens.css`; nothing else holds a literal.

- **Chrome is light**, matching the operator's other tool, SattrackSlop: `--surface` #f2f4f5, `--panel` #ffffff, `--ink` #0e1a1f, `--rule` #cbd6db.
- **Instrument windows stay dark** (`--void` #0b1116): camera, 3D globe, waterfall. A night sky on a white card reads as a broken image.
- **Three data hues, used everywhere**: `--track` #0086ad (orbit, ground track), `--contact` #b4670f (happening now), `--observer` #c42a6e (the station). Three hues stay distinct under deuteranopia.

## Other rules

- System font stacks, not Google Fonts: on an isolated LAN a webfont link fails silently. Numbers are monospaced and tabular.
- The 3D globe must render correctly with nothing downloaded: it uses NASA Blue Marble if `tools/fetch_vendor.sh` fetched it, otherwise draws Natural Earth coastlines, and its heading says which.
- The globe is earth-fixed (matching the 2D ground track) and renders on demand rather than at 60 Hz.
- Ground tracks and footprints are split at the antimeridian.
- Grafana's badge is masked with `.graf-cell::after`, since its cross-origin iframes cannot be styled.
