# The Board — design system (fresh for this project, Dec 29 2026)
Not the portfolio. Not a SaaS kit. A dark room where photographs are judged.
## Idea
Photographers don't need another feed. They need a board they can actually hold.
City x Category arenas, a holder who defends weekly, blind judging by dragging
the raw-to-edit seam. The seam is the logo, the slider, the rating and the
processing line. One motion: the Exposure Sweep.
## Tokens
Canvas #05090a / deep teal #1a2f33; ink #f1fbff; muted rgba(241,251,255,.62);
mint #30d4f1 semantic ONLY (seam, holder, live, primary action); pale #96effe;
danger #f13030. Geist variable, tight display (-.04em), tabular numerals.
Radius: frames 18px, pills full, sheets 24px. Glass = thin chrome over photos only.
## Motion
--ease-out cubic-bezier(.23,1,.32,1); --ease-pop cubic-bezier(.16,1,.3,1) small
controls only; press 140ms scale(.97); UI <=300ms; sweep 1100ms once per frame,
interruptible; transform/opacity/clip-path only; reduced motion = dissolves.
## Rules
Photo is the UI. No card-grid SaaS, no purple, no eyebrow-label wallpaper,
no stock copy, no dead buttons, no blank/beige photo placeholders ever.
Mint is the only saturated color. Uneven numbers. Photographer words:
board, holder, settles, recreated, respect, raw, brackets.
Mobile: full-bleed 4:5 frames, bottom nav, affiliate face room top-right
(chrome kept low/left), upload never covered. Desktop: frame column + rail.
## Audit waivers (Dec 29, impeccable + hallmark run)
- Geist flagged "overused font": it is AutoHDR's brand face, kept deliberately.
- RAW/EDITED seam tags tracked caps: functional photo labels, kept.
- Middle-dot meta strings: photographer EXIF/byline register, kept.
- Rail kickers: section labels over dark panels, kept for scanability.
- Seam-band hidden at rest: decorative sweep effect only.
- Spacing reflex (24b): layout tuned by eye for frames, not a 4px grid.
Fixed from audits: tokenized colors, transform-only processing seam,
overflow-x clip, muted autoplay, pure black/white removed.
