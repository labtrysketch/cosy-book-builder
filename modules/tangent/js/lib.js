/* Tangent library: IndexedDB storage, PDF reading (pdf.js) and page rasterising. */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  const D = () => CBB.TangentDetect;
  const DB = "cbb-tangent", META = "meta", FILES = "files";
  let dbp = null; const mem = { meta: new Map(), files: new Map() };
  function open() {
    if (dbp) return dbp;
    dbp = new Promise(res => {
      try {
        const rq = indexedDB.open(DB, 1);
        rq.onupgradeneeded = () => { const db = rq.result; db.createObjectStore(META, { keyPath: "id" }); db.createObjectStore(FILES); };
        rq.onsuccess = () => res(rq.result); rq.onerror = () => res(null); rq.onblocked = () => res(null);
      } catch (e) { res(null); }
    });
    return dbp;
  }
  async function tx(store, mode, fn) {
    const db = await open(); if (!db) return null;
    return new Promise(res => { try { const t = db.transaction(store, mode), r = fn(t.objectStore(store)); t.oncomplete = () => res(r && "result" in r ? r.result : true); t.onerror = () => res(null); t.onabort = () => res(null); } catch (e) { res(null); } });
  }
  const uid = () => "t" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  async function list() { const r = await tx(META, "readonly", s => s.getAll()); const arr = r || Array.from(mem.meta.values()); return arr.sort((a, b) => (a.added || 0) - (b.added || 0)); }
  async function saveMeta(e) { mem.meta.set(e.id, e); await tx(META, "readwrite", s => s.put(e)); }
  async function putFile(id, blob) { mem.files.set(id, blob); await tx(FILES, "readwrite", s => s.put(blob, id)); }
  async function getFile(id) { if (mem.files.has(id)) return mem.files.get(id); const b = await tx(FILES, "readonly", s => s.get(id)); if (b) mem.files.set(id, b); return b || null; }
  async function remove(id) { mem.meta.delete(id); mem.files.delete(id); docs.delete(id); await tx(META, "readwrite", s => s.delete(id)); await tx(FILES, "readwrite", s => s.delete(id)); }

  /* ---------- pdf.js ---------- */
  let workerReady = false;
  function pdfjs() {
    const lib = window.pdfjsLib; if (!lib) throw new Error("The PDF reader didn’t load. Reload the page and try again.");
    if (!workerReady) { if (!lib.GlobalWorkerOptions.workerSrc) lib.GlobalWorkerOptions.workerSrc = "vendor/pdf.worker.min.js"; workerReady = true; }
    return lib;
  }
  const docs = new Map();
  async function openDoc(id, blob) {
    if (docs.has(id)) return docs.get(id);
    const buf = await blob.arrayBuffer();
    const doc = await pdfjs().getDocument({ data: new Uint8Array(buf) }).promise;
    docs.set(id, doc); return doc;
  }
  async function pageSize(doc, n) { const p = await doc.getPage(n), v = p.getViewport({ scale: 1 }); return { w: v.width / 72, h: v.height / 72, page: p }; }

  /* Read a PDF file: size, page count, trim/bleed guess, one thumbnail. Returns the library entry (not yet saved). */
  async function readFile(file) {
    const id = uid();
    const doc = await openDoc(id, file);
    const n = doc.numPages;
    const first = await pageSize(doc, 1);
    const sizes = [first];
    if (n > 2) sizes.push(await pageSize(doc, Math.ceil(n / 2))); if (n > 1) sizes.push(await pageSize(doc, n));
    const mixed = sizes.some(s => !D().near(s.w, first.w, 0.03) || !D().near(s.h, first.h, 0.03));
    const w = Math.round(first.w * 1000) / 1000, h = Math.round(first.h * 1000) / 1000;
    const det = D().detect(w, h), nm = D().cleanName(file.name);
    // thumbnail
    const tw = 240, sc = tw / first.w / 72 * 72 / 1; // pixels per inch scaled so width = tw
    const vp = first.page.getViewport({ scale: tw / (first.w * 72) * 1 });
    const c = document.createElement("canvas"); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
    const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
    await first.page.render({ canvasContext: x, viewport: vp }).promise; void sc;
    const entry = { id, name: nm.name, file: file.name, size: file.size, mod: file.lastModified || 0, pages: n, w, h, trimId: det.trim ? det.trim.id : null, trimW: det.trim ? det.trim.w : null, trimH: det.trim ? det.trim.h : null, bleed: det.bleed, kind: det.kind, mixed, hints: nm.hints, thumb: c.toDataURL("image/jpeg", 0.8), added: Date.now() };
    return entry;
  }

  const hashStr = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return s.length + ":" + h; };

  /* Rasterise pages [from..to] of an entry onto the book's page geometry.
     dest: { trim:{w,h}, bleed, startIndex }  (startIndex = index of the first inserted page in the book; even = right-hand page) */
  async function rasterise(entry, from, to, dest, onProgress, shouldStop) {
    const blob = await getFile(entry.id); if (!blob) throw new Error("The stored PDF for “" + entry.name + "” is missing. Add it to the library again.");
    const doc = await openDoc(entry.id, blob), DPI = 300, out = [];
    const seen = new Map();
    for (let n = from; n <= to; n++) {
      if (shouldStop && shouldStop()) throw new Error("Stopped.");
      const page = await doc.getPage(n), v1 = page.getViewport({ scale: 1 });
      const src = { w: v1.width / 72, h: v1.height / 72, trim: entry.trimId ? { w: entry.trimW, h: entry.trimH } : null, bleed: entry.bleed };
      const srcRecto = (n - 1) % 2 === 0, destRecto = (dest.startIndex + (n - from)) % 2 === 0;
      const m = D().mapping(src, dest, srcRecto, destRecto);
      const W = Math.round(m.sheet.w * DPI), H = Math.round(m.sheet.h * DPI);
      const canvas = document.createElement("canvas"); canvas.width = W; canvas.height = H;
      const ctx = canvas.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H);
      const vp = page.getViewport({ scale: DPI / 72 * m.scale });
      await page.render({ canvasContext: ctx, viewport: vp, transform: [1, 0, 0, 1, m.dx * DPI, m.dy * DPI], intent: "print", background: "#ffffff" }).promise;
      let url = canvas.toDataURL("image/jpeg", 0.85); const h = hashStr(url);
      if (seen.has(h)) url = seen.get(h); else seen.set(h, url);
      out.push({ url, hash: h, srcPage: n, mode: m.mode });
      canvas.width = canvas.height = 1;
      if (onProgress) onProgress(n - from + 1, to - from + 1);
      if (n % 2 === 0) await new Promise(r => setTimeout(r, 0));
    }
    return out;
  }

  async function addFiles(files, onProgress) {
    const existing = await list(), res = { added: [], skipped: [], failed: [] };
    const all = Array.from(files);
    const pdfs = all.filter(f => /\.pdf$/i.test(f.name) || f.type === "application/pdf");
    all.filter(f => !pdfs.includes(f)).forEach(f => { if (!/^\./.test(f.name)) res.failed.push({ name: f.name, why: /\.(zip|idml|indd|ai)$/i.test(f.name) ? "Only the PDF files are needed. Skipped." : "Not a PDF." }); });
    pdfs.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    let i = 0;
    for (const f of pdfs) {
      i++; if (onProgress) onProgress(i, pdfs.length, f.name);
      if (existing.some(e => e.file === f.name && e.size === f.size)) { res.skipped.push(f.name); continue; }
      try { const e = await readFile(f); await putFile(e.id, f); await saveMeta(e); existing.push(e); res.added.push(e); }
      catch (err) { res.failed.push({ name: f.name, why: "Could not read this PDF. " + (err && err.message ? err.message : "") }); }
    }
    return res;
  }

  CBB.TangentLib = { list, saveMeta, remove, getFile, readFile, rasterise, addFiles };
})();
