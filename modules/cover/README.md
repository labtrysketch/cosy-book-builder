# Cover module (Cover Calculator + Cover Designer)

Two sidebar items under **Create**, registered from `modules/cover/cover.js` (one line in `modules/manifest.js`):

- **Cover Calculator** – KDP-style calculator: paperback or hardcover, interior/paper type, trim size (or custom), page count, in/mm, left-to-right or right-to-left. Gives full cover size with bleed (or hardcover wrap), spine width, pixel size at 300 DPI, and downloads a guide template as PDF (exact size, vector) or 300 DPI PNG. "Open in Cover Designer" carries the setup across.
- **Cover Designer** – Fabric.js canvas at 300 DPI with KDP guides (bleed/wrap, trim, safe zone, spine + spine-text safe area, hinge, barcode area), image import (front/back/full wrap, fill or fit), layers, text (Google Fonts, outline, shadow, curved text), shapes/stickers, patterns and gradients, spine text, blurb box, barcode box and optional ISBN-13 barcode, undo/redo, autosave, project file, pre-flight checks, and exports (KDP PDF, 300 DPI PNG, front JPG at print size or Kindle 1600 x 2560).

Standalone: open `modules/cover/index.html` through any static server (the page uses `../../style.css`).

## Measurements

Paperback (KDP "Create a Paperback Cover"): bleed 0.125 in top/bottom/outside, safe zone 0.125 in inside trim and from the spine fold, spine = pages x 0.002252 (white / standard colour), 0.0025 (cream), 0.002347 (premium colour) in; spine text from 79 pages with 0.0625 in clear of each fold; barcode 2 x 1.2 in, 0.25 in from the spine fold and 0.25 in above the trim.

Hardcover (case laminate; KDP "Create a Hardcover Cover" and KDP's calculator values): wrap 15 mm (0.591 in) on every edge, board = trim + 5 mm wide and + 6 mm tall, hinge 10 mm each side of the spine (no text or barcode), spine = pages x paper + 4.8 mm, safe zone 0.125 in inside the board edge, barcode 0.25 in from the hinge and 0.375 in above the board edge. Hardcover is offered in 5.5x8.5, 6x9, 6.14x9.21, 7x10 and 8.25x11 in, 75 to 550 pages, black and white (white/cream) or premium colour only.

All geometry lives in `js/kdp-cover.js` (pure functions, no DOM).

## Tests

- `node tests/test-kdp.mjs` – geometry checks (no browser needed).
- `tests/e2e.mjs`, `tests/e2e2.mjs` – browser tests using `puppeteer-core` and Chrome against a local static server on port 8765 (they write exports and screenshots outside the repo).

## Notes

- Images are kept out of undo history and localStorage: they live in memory and IndexedDB, so the autosave survives a refresh in the same browser. Use **Save** in the designer for a portable project file that includes the images.
- Fonts come from Google Fonts, so they need an internet connection. Offline, text falls back to a system font.
