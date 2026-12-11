/* Puzzle Creator add-on: repeatable PDFs. The first time a book is exported it gets a fixed date stamp (saved in the
   puzzle settings), and the PDF file id comes from the book code, so Save JSON → Open → Make PDF gives the same file. */
(function (root) {
  const NS = (root.CBBP = root.CBBP || {}), H = NS.bookHooks; if (!H) return;
  function hex32(s) { let a = 0x811c9dc5, b = 0x9e3779b9, c = 0x85ebca6b, d = 0xc2b2ae35; for (let i = 0; i < s.length; i++) { const k = s.charCodeAt(i); a = Math.imul(a ^ k, 16777619); b = Math.imul(b ^ k, 2246822519); c = Math.imul(c ^ k, 3266489917); d = Math.imul(d ^ k, 668265263); } return [a, b, c, d].map((x) => (x >>> 0).toString(16).padStart(8, "0")).join("").toUpperCase(); }
  H.pdfDoc.push((doc, cfg) => {
    if (/\|preview/.test(String(cfg.seed))) return;
    if (!cfg.pdfStamp) { cfg.pdfStamp = Math.floor(Date.now() / 1000) * 1000; try { NS.ui.live && NS.ui.live.changed(false); } catch (e) {} }
    try { doc.setCreationDate(new Date(cfg.pdfStamp)); } catch (e) {}
    try { doc.setFileId(hex32(String(cfg.seed) + "|" + cfg.title + "|" + cfg.trimId)); } catch (e) {}
  });
})(typeof window !== "undefined" ? window : globalThis);
