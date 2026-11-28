/* Shared page-spec builder + own PDF export + "add to Interior" for the colouring module. */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  const L = () => CBB.ColouringLayout, R = () => CBB.ColouringRender;

  const DEFAULTS = () => ({
    cleanup: Object.assign({}, CBB.Cleanup.DEFAULTS),
    place: "fit", extra: 0.15, autoRotate: true,
    sided: "single", back: "blank", backText: "Thank you for colouring!", pad: true,
    caption: { pos: "none", size: 20, font: "fredoka" },
    front: { title: true, belongs: true, test: true, titleText: "My Colouring Book", subtitle: "Cosy designs to colour", author: "", belongsText: "This book belongs to" }
  });

  function mergeSettings(st) {
    const d = DEFAULTS(); st.s = st.s || {};
    for (const k of Object.keys(d)) {
      if (d[k] && typeof d[k] === "object") st.s[k] = Object.assign(d[k], st.s[k] || {}); else if (st.s[k] === undefined) st.s[k] = d[k];
    }
    st.images = st.images || [];
    return st.s;
  }
  const cleanupFor = (st, art) => art && art.custom ? Object.assign({}, st.s.cleanup, art.cu || {}) : st.s.cleanup;

  /* Full page list with geometry for the current project and settings. */
  function specs(project, st) {
    const K = CBB.KDP, s = st.s;
    const trim = K.trimById(project.trimId), sheet = K.sheetSize(trim, project.bleed);
    const pl = L().plan({ front: { title: s.front.title, belongs: s.front.belongs, test: s.front.test }, sided: s.sided, back: s.back, pad: s.pad, minPages: K.MIN_PAGES }, st.images.length);
    const total = pl.pages.length;
    const out = pl.pages.map((p) => {
      const margins = K.pageMargins(p.index, total, project.bleed);
      const base = K.contentBox(sheet, margins);
      const e = s.place === "bleed" ? 0 : Math.max(0, Number(s.extra) || 0);
      const box = { x: base.x + e, y: base.y + e, w: Math.max(0.5, base.w - 2 * e), h: Math.max(0.5, base.h - 2 * e) };
      const spec = Object.assign({}, p, { sheet, margins, box, bleed: project.bleed });
      if (p.type === "art") {
        const art = st.images[p.art]; spec.art = art;
        let imgBox = box;
        const capOn = s.caption.pos !== "none" && (art.caption || "").trim();
        if (capOn) { const ch = (s.caption.size || 20) * 1.9 / 72; imgBox = { x: box.x, w: box.w, y: s.caption.pos === "top" ? box.y + ch : box.y, h: box.h - ch }; }
        if (s.place === "bleed") imgBox = { x: 0, y: 0, w: sheet.w, h: sheet.h };
        spec.imgBox = imgBox;
        const mode = s.place === "fit" ? "fit" : "fill";
        spec.placement = L().placement({ w: art.w, h: art.h }, imgBox, mode, art.rot || 0, s.autoRotate && !(art.rot));
        spec.dpi = spec.placement.dpi;
      }
      return spec;
    });
    return { specs: out, notes: pl.notes, sheet, trim };
  }

  function makeEnv(st, getImage, dpi) {
    return { settings: Object.assign({}, st.s, { backText: st.s.backText }), dpi, imageFor: getImage, cleanup: (art) => cleanupFor(st, art) };
  }

  async function buildAll(project, st, getImage, dpi, onProgress) {
    const sp = specs(project, st), env = makeEnv(st, getImage, dpi), res = [];
    await R().ensureFonts();
    for (let i = 0; i < sp.specs.length; i++) {
      res.push(Object.assign({ spec: sp.specs[i] }, await R().renderPage(sp.specs[i], env)));
      if (onProgress) onProgress(i + 1, sp.specs.length);
      if (i % 3 === 2) await new Promise(r => setTimeout(r, 0));
    }
    return { pages: res, sheet: sp.sheet, notes: sp.notes };
  }

  function hash(str) { let h = 5381; for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0; return str.length + ":" + h; }
  const toJpeg = (canvas, q) => canvas.toDataURL("image/jpeg", q || 0.93);

  async function exportPdf(project, st, getImage, onProgress) {
    const { jsPDF } = window.jspdf, B = await buildAll(project, st, getImage, 300, onProgress);
    const sh = B.sheet; let doc = null;
    B.pages.forEach((p, i) => {
      if (!doc) doc = new jsPDF({ unit: "in", format: [sh.w, sh.h], orientation: sh.w > sh.h ? "l" : "p", compress: true, hotfixes: ["px_scaling"] });
      else doc.addPage([sh.w, sh.h], sh.w > sh.h ? "l" : "p");
      if (p.canvas) doc.addImage(toJpeg(p.canvas), "JPEG", 0, 0, sh.w, sh.h, undefined, "FAST");
      p.canvas = null;
    });
    return { blob: doc.output("blob"), pages: B.pages.length, sheet: sh };
  }

  /* Replace this module's earlier pages in the Interior, then add the new ones as `imported` / `blank` sections. */
  async function addToInterior(project, st, getImage, mode, onProgress) {
    const Bd = CBB.Builder, B = await buildAll(project, st, getImage, 300, onProgress);
    const secs = []; let last = null, lastKey = null;
    B.pages.forEach((p, i) => {
      let key, make;
      if (!p.canvas) { key = "blank"; make = () => Bd.newSection("blank", 1, { variant: "plain", opts: { src: "colouring" } }); }
      else {
        const url = toJpeg(p.canvas); key = "img:" + hash(url);
        const type = p.spec.type, name = "colouring-" + String(i + 1).padStart(3, "0") + "-" + (type === "art" ? (p.spec.art.name || "art").replace(/\.[a-z0-9]+$/i, "").replace(/[^a-z0-9]+/gi, "-").slice(0, 30) : type) + ".jpg";
        make = () => Bd.newSection("imported", 1, { image: url, imageName: name, opts: { src: "colouring" } });
      }
      if (last && key === lastKey) last.count++; else { last = make(); lastKey = key; secs.push(last); }
      p.canvas = null;
    });
    const first = project.sections.findIndex(s => s.opts && s.opts.src === "colouring");
    let at = mode === "start" ? 0 : project.sections.length;
    if (mode === "replace") {
      const keep = project.sections.filter(s => !(s.opts && s.opts.src === "colouring"));
      at = first < 0 ? keep.length : Math.min(first, keep.length); project.sections.length = 0; project.sections.push(...keep);
    }
    project.sections.splice(at, 0, ...secs);
    return { pages: B.pages.length, sections: secs.length };
  }

  CBB.ColouringBuild = { DEFAULTS, mergeSettings, cleanupFor, specs, makeEnv, buildAll, exportPdf, addToInterior, toJpeg };
})();
