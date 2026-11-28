# Colouring Book Maker

Create → Colouring Book Maker. Files: `colouring.js` (loader), `js/cleanup.js` (pure image clean-up), `js/layout.js` (page plan + placement),
`js/render.js` (page canvases), `js/build.js` (specs, own PDF export, add-to-Interior), `js/store.js` (IndexedDB originals), `js/ui.js`, `css/colouring.css`.

Originals stay in IndexedDB (`cbb-colouring`); settings and the picture list live in `project.data.colouring`. "Add to my Interior" writes finished 300 DPI
JPEG pages into `project.sections` (`imported` / `blank`, tagged `opts.src = "colouring"` and replaced on the next add).

Tests: `node tests/test-cleanup.mjs`, `node tests/test-layout.mjs`, `tests/e2e.mjs` (puppeteer, needs a static server and `/workspace/book-builder/testdata/colouring/*.png`).
