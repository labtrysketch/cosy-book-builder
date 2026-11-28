# Cosy Book Builder

**Live:** (this line is updated once the site is on Vercel)

A Book Bolt-style studio for Lisa’s KDP low-content books. Everything runs in the browser (open `index.html` or the live site). Nothing is uploaded.

## In this foundation

- **Create → Interior:** KDP trim sizes (5×8, 5.5×8.5, 6×9, 7×10, 8×10, 8.5×8.5, 8.5×11), optional 0.125 in bleed, and inside margins that grow with page count per KDP’s rules. Add N pages of a template, reorder or delete sections, preview facing-page gutters, and export a print-ready interior PDF at true size (vendored jsPDF).
- **Create → Cover template:** full wrap size including spine (white paper 0.002252 in/page, cream 0.0025 in/page) and a 300 dpi PNG with bleed, trim, spine and barcode guides.
- **Project files:** autosave in this browser, plus Save JSON / Open JSON.
- **Modules:** Research, Puzzles and Listing (and a full cover designer) plug in through the contract in [MODULES.md](MODULES.md).

Sister apps (sidebar): [Tile maker](https://smile-tile.vercel.app), [Sketchpad](https://cosy-vector-sketchpad.vercel.app), [Pattern checker](https://cosy-pattern-checker.vercel.app).

## Quick try

1. Open the app, leave the trim at 6 × 9 in, pick **Lined**, and click **Add pages** (24).
2. Flip through the preview — odd pages have the wider gutter on the left. Tick **Bleed** if you want a 6.125 × 9.25 in PDF page.
3. **Export interior PDF** for the manuscript, and **Create → Cover template** to download the wrap PNG.
