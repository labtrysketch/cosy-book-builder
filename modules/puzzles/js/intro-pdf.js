/* Puzzle Creator add-on: Intro = "Upload a PDF". The uploaded PDF's pages are placed, as they are (their own fonts and
   layout), before the puzzle pages, replacing the typed or default How to Play pages. Pages of a different size are
   scaled to fit and centred. The PDF is kept (base64) in the Puzzle Creator settings, so Save JSON keeps it.
   Uses pdf-lib, which the Review module already ships (modules/review/pdf-lib.min.js). */
(function (root) {
  const NS = (root.CBBP = root.CBBP || {}), B = NS.book, H = NS.bookHooks;
  if (!B || !H) return;
  const usePdf = (cfg) => cfg.introMode === "pdf" && cfg.introPdf && cfg.introPdf.data;
  let libP = null;
  function pdfLib() {
    if (window.PDFLib) return Promise.resolve(window.PDFLib);
    if (!libP) libP = new Promise((res, rej) => { const sc = document.querySelector('script[src*="puzzles/js/intro-pdf.js"]'); const base = sc ? sc.src : location.href; const s = document.createElement("script"); s.src = new URL("../../review/pdf-lib.min.js", base).href; s.onload = () => res(window.PDFLib); s.onerror = () => rej(new Error("Couldn't load the PDF merge library")); document.body.appendChild(s); });
    return libP;
  }
  const b64ToBytes = (d) => { const s = atob(d.replace(/^data:[^,]*,/, "")), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };

  /* placeholder intro pages in the layout */
  H.layout.push((cfg, pages) => {
    if (!usePdf(cfg)) return;
    const idx = pages.map((p, i) => (p.kind === "howto" ? i : -1)).filter((i) => i >= 0); if (!idx.length) return;
    const n = cfg.introPdf.pages || 1, add = [];
    for (let k = 0; k < n; k++) add.push({ kind: "howto", number: false, introPdf: k, draw(g, P, pal) {
      if (P.kind === "canvas" && P.ctx) drawPreview(P, g, k, cfg);
      else { const c = g.content; P.text("Intro PDF page " + (k + 1), c.x + c.w / 2, c.y + c.h / 2, { size: 14, align: "center", color: pal.muted || "#999999" }); }
    } });
    pages.splice(idx[0], idx.length, ...add);
  });

  /* preview: render the uploaded page with pdf.js if available */
  const prevCache = {};
  async function drawPreview(P, g, k, cfg) {
    const key = cfg.introPdf.name + "|" + cfg.introPdf.data.length + "|" + k;
    try {
      if (!prevCache[key] && window.pdfjsLib) {
        const doc = await pdfjsLib.getDocument({ data: b64ToBytes(cfg.introPdf.data) }).promise;
        const pg = await doc.getPage(k + 1), vp1 = pg.getViewport({ scale: 1 });
        const cv = document.createElement("canvas"); const sc = 110 / 72 * 2; cv.width = vp1.width * sc; cv.height = vp1.height * sc;
        await pg.render({ canvasContext: cv.getContext("2d"), viewport: pg.getViewport({ scale: sc }) }).promise;
        prevCache[key] = { cv, w: vp1.width, h: vp1.height };
      }
      const im = prevCache[key]; if (!im) return;
      const W = g.sheet.w, Hh = g.sheet.h, s = Math.min(W / (im.w / 72), Hh / (im.h / 72));
      const w = (im.w / 72) * s, h = (im.h / 72) * s;
      P.ctx.drawImage(im.cv, (W - w) / 2, (Hh - h) / 2, w, h);
    } catch (e) { /* preview only */ }
  }

  /* merge into the finished jsPDF document */
  async function merge(doc, book) {
    const cfg = book.cfg; if (!usePdf(cfg)) return null;
    const PDFLib = await pdfLib();
    const base = await PDFLib.PDFDocument.load(doc.output("arraybuffer"));
    const intro = await PDFLib.PDFDocument.load(b64ToBytes(cfg.introPdf.data), { ignoreEncryption: true });
    const out = await PDFLib.PDFDocument.create();
    const slots = book.pages.map((p, i) => (p.introPdf != null ? i : -1)).filter((i) => i >= 0);
    const emb = await out.embedPdf(intro, intro.getPageIndices());
    for (let i = 0; i < base.getPageCount(); i++) {
      const k = slots.indexOf(i);
      if (k < 0) { const [cp] = await out.copyPages(base, [i]); out.addPage(cp); continue; }
      const bp = base.getPage(i), { width: W, height: Hh } = bp.getSize();
      const page = out.addPage([W, Hh]);
      const e = emb[k]; if (!e) continue;
      const s = Math.min(W / e.width, Hh / e.height);
      page.drawPage(e, { x: (W - e.width * s) / 2, y: (Hh - e.height * s) / 2, xScale: s, yScale: s });
    }
    try { const d = base.getCreationDate && base.getCreationDate(); if (d) out.setCreationDate(d); out.setModificationDate(d || new Date(0)); } catch (e) {}
    const bytes = await out.save({ useObjectStreams: false });
    return new Blob([bytes], { type: "application/pdf" });
  }
  NS.introPdf = { merge, usePdf };

  /* wrap the download so the merged file is what gets saved */
  const origMount = NS.ui && NS.ui.mount;
  if (!origMount) return;
  NS.ui.mount = function (container, ctx) {
    origMount(container, ctx);
    const L = NS.ui.live; if (!L) return;
    const cfg = L.cfg, root = L.root;
    const card = root.querySelector("#pz_howToCard"); if (!card || card.querySelector("#pz_introChoice")) return;
    const box = document.createElement("div"); box.id = "pz_introChoice";
    box.innerHTML = `<div style="display:flex;gap:16px;margin-bottom:8px"><label class="pz-check"><input type="radio" name="pz_introMode" value="type"> Type my How to Play</label><label class="pz-check"><input type="radio" name="pz_introMode" value="pdf"> Upload a PDF</label></div>
      <div id="pz_introUpload" hidden><div class="pz-upload"><button type="button" class="pz-btn pz-ghost" id="pz_introPick">Choose a PDF…</button> <input type="file" id="pz_introFile" accept="application/pdf,.pdf" hidden> <button type="button" class="pz-btn pz-link" id="pz_introRemove" hidden>Remove</button></div><p class="pz-hint" id="pz_introInfo"></p></div>`;
    card.querySelector("h2").after(box);
    const $ = (id) => box.querySelector("#pz_" + id);
    const typed = Array.from(card.children).filter((el) => el !== box && el.tagName !== "H2");
    function trimMismatch() {
      const ip = cfg.introPdf; if (!ip || !ip.sizes) return "";
      const t = B.trimById(cfg.trimId), bad = ip.sizes.filter(([w, h]) => Math.abs(w - t.w) > 0.02 || Math.abs(h - t.h) > 0.02);
      if (!bad.length) return "";
      const uniq = [...new Set(bad.map(([w, h]) => w.toFixed(2) + " × " + h.toFixed(2) + " in"))];
      return ` ⚠️ ${bad.length} page${bad.length > 1 ? "s are" : " is"} ${uniq.join(", ")}, not the book's ${t.w} × ${t.h} in. Those pages are scaled to fit and centred.`;
    }
    function sync() {
      const mode = cfg.introMode === "pdf" ? "pdf" : "type";
      box.querySelectorAll('input[type=radio]').forEach((r) => (r.checked = r.value === mode));
      $("introUpload").hidden = mode !== "pdf";
      typed.forEach((el) => (el.style.display = mode === "pdf" ? "none" : ""));
      const ip = cfg.introPdf;
      $("introRemove").hidden = !ip;
      $("introInfo").textContent = ip ? `${ip.name}: ${ip.pages} page${ip.pages === 1 ? "" : "s"}. These pages go before the puzzles, in place of the How to Play pages.` + trimMismatch()
        : mode === "pdf" ? "No PDF chosen yet, so the typed text (or the usual How to Play page) is used." : "";
    }
    box.querySelectorAll('input[type=radio]').forEach((r) => (r.onchange = () => { cfg.introMode = r.value; sync(); L.changed(false); }));
    $("introPick").onclick = () => $("introFile").click();
    $("introFile").onchange = async (e) => {
      const f = e.target.files && e.target.files[0]; e.target.value = ""; if (!f) return;
      try {
        const buf = await f.arrayBuffer(), PDFLib = await pdfLib();
        const d = await PDFLib.PDFDocument.load(buf, { ignoreEncryption: true });
        const sizes = d.getPages().map((p) => { const s = p.getSize(); return [+(s.width / 72).toFixed(3), +(s.height / 72).toFixed(3)]; });
        let bin = ""; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 0x8000) bin += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
        cfg.introPdf = { name: f.name, pages: d.getPageCount(), sizes, data: btoa(bin) }; cfg.introMode = "pdf";
        sync(); L.changed(false);
      } catch (err) { $("introInfo").textContent = "Couldn't read that PDF: " + (err.message || err); }
    };
    $("introRemove").onclick = () => { delete cfg.introPdf; sync(); L.changed(false); };
    sync();
    const iv = setInterval(() => { if (!document.body.contains(box)) return clearInterval(iv); sync(); }, 2000);
  };

  const origBuild = B.buildPdf;
  B.buildPdf = async function (book, JS, onProgress, cancel) {
    const doc = await origBuild.call(this, book, JS, onProgress, cancel);
    if (!usePdf(book.cfg)) return doc;
    try {
      if (onProgress) onProgress(1, 1, "Adding your intro PDF");
      const m = await merge(doc, book);
      if (m) { const buf = await m.arrayBuffer(), oo = doc.output.bind(doc); doc.output = (type, o) => (type === "blob" || type == null ? new Blob([buf], { type: "application/pdf" }) : type === "arraybuffer" ? buf : oo(type, o)); }
    } catch (e) { console.warn("Intro PDF merge failed", e); throw new Error("Couldn't add your intro PDF: " + (e.message || e)); }
    return doc;
  };
})(typeof window !== "undefined" ? window : globalThis);
