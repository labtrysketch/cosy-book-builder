# Tangent Library

Create → Tangent Library. Drop downloaded Tangent Templates PDFs (or a folder). Each PDF is read with pdf.js (page size, page count), the trim size and bleed are detected
(`js/detect.js`), the name is tidied from the file name, and the PDF plus a thumbnail are saved in IndexedDB (`cbb-tangent`), so the library survives reloads and is shared by all projects.
"Add to book" rasterises a page range at 300 DPI onto the book's exact sheet (crops or pads bleed, scales if the trim differs) and inserts it as `imported` sections tagged
`opts.src = "tangent"`. Tests: `node tests/test-detect.mjs`, `tests/e2e.mjs` (puppeteer; needs `/workspace/book-builder/testdata/tangent/*.pdf`, generated with reportlab).
