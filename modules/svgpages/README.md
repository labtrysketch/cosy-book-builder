# Artboards (SVG book)

Create → **Artboards (SVG book)**. Build a book from SVG pages, like InDesign / Acrobat / Illustrator's artboards.

- **Pages panel:** thumbnails of the real book (title, copyright, artwork, blank backs). Drag to reorder, ▲ ▼, duplicate, insert blank page, delete (with Undo), sort by filename. Shift/Ctrl-click to select several.
- **Add SVGs / Add a folder**, or drop files or a folder on the panel. Pages go in by natural filename order (`page2` before `page10`). Non-SVG files are skipped and counted.
- **SVG stays SVG.** Each page keeps its SVG text inside the project (`project.data.svgpages.pages[].svg`). Nothing is rasterized on import. Scripts and `<foreignObject>` are stripped; the rest is left as you gave it.
- **Page tab:** Fit in safe area / Fill page / Actual size, size %, move, turn, reset; **Edit in Sketchpad** (round trip), Replace SVG, Download SVG, Revert to the imported SVG, Edit SVG code. A line-art check flags colour and embedded pictures.
- **Book tab:** all KDP trim sizes (8 × 10 in is the default), bleed on/off, paper, safe margin, blank backs, 24-page minimum padding, title page and copyright page text. Gutter comes from KDP's page-count rules (`CBB.KDP.insideMargin`).
- **Stage:** true-size page with trim, bleed, KDP minimum margin, safe area and gutter drawn on; optional facing pages.
- **Export book PDF:** *Vector* (svg2pdf.js, fonts embedded) or *300 DPI pictures*. **Use in Interior…** turns the pages into 300 DPI pictures in the Interior so the top Export button works too.

Files: `svgpages.js` loader, `js/core.js` (pure: measure, fit/place, page sequence; tested by `tests/test-core.mjs`), `js/export.js` (layout + PDF), `js/bridge.js` (Sketchpad round trip), `js/ui.js`, `css/svgpages.css`. Vendored: `vendor/svg2pdf.umd.min.js` (svg2pdf.js 2.9.0, MIT).

Sketchpad round trip: the Book Builder opens `https://cosy-vector-sketchpad.vercel.app/#book-builder`, waits for `cvs-ready`, posts `cbb-open` {id,name,svg}; the Sketchpad answers `cvs-save` {id,name,svg}. Origins are checked on both sides. Override the Sketchpad address with `window.CBB_SKETCHPAD_URL` or `localStorage["cbb.sketchpadUrl"]`.
