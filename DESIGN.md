# The Board — design system (fresh for this project, Dec 29 2026)
Not the portfolio. Not a SaaS kit. A dark room where photographs are judged.
## Idea
Photographers don't need another feed. They need a board they can actually hold.
City x Category arenas, a holder who defends weekly, blind judging by dragging
the raw-to-edit seam. The seam is the logo, the slider, the rating and the
processing line. One motion: the Exposure Bloom — light spills from the seam into the frame as raw resolves to edited; release pulses the bloom. No binary/ASCII glyphs anywhere (Rahul, Dec 29).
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

## Studio motion system (06-studio-motion.md, applied Dec 29)
Tokens verbatim: ease-out (.23,1,.32,1), ease-inout (.77,0,.175,1), drawer
(.32,.72,0,1), snappy (.2,.8,.2,1); press 120 / micro 160 / UI 220 / exit 160 /
sheet 380 / page 320 / reveal 640 / hero+sweep 1100 cap; stagger 45ms max 5.
One hero motion per screen; frequency decides duration; interruptible or it
doesn't ship; mask don't fade; exit faster than enter; origin-aware sheets;
seam + calculator as Teenage-Engineering instruments (ticks, mono readouts,
one mint accent); transform/opacity/clip-path only; reduced-motion designed.
Banned and removed: seam texture/checker, marquee ticker, magnetic utility
buttons, card tilt, random parallax, fade-up-everything, elastic layout bounce.
