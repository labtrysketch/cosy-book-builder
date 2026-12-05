/* Artboards (SVG book): layout of the whole book + export (vector PDF via svg2pdf.js, or 300 DPI pictures). */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  const C = CBB.SvgPagesCore, K = () => CBB.KDP;
  const DPI = 300;
  const dir = () => CBB.SvgPagesDir || "modules/svgpages/";
  const vendor = () => new URL("../../vendor/", new URL(dir(), document.baseURI)).href;
  const loaded = {};
  function loadScript(src) {
    if (loaded[src]) return loaded[src];
    return (loaded[src] = new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = () => rej(new Error("Could not load " + src)); document.body.appendChild(s); }));
  }
  async function ensureVector() {
    if (!(window.jspdf && window.jspdf.jsPDF)) await loadScript(vendor() + "jspdf.umd.min.js");
    if (!window.svg2pdf) await loadScript(vendor() + "svg2pdf.umd.min.js");
  }
  async function ensureFonts() {
    const base = new URL("../puzzles/fonts/", new URL(dir(), document.baseURI)).href;
    for (const f of ["nunito", "cosybun"]) if (!(window.CBBP && CBBP.fontData && CBBP.fontData[f])) { try { await loadScript(base + f + ".js"); } catch (e) { /* falls back to Helvetica */ } }
  }
  const FONT = { head: "cosybun", body: "nunito" };
  function registerPdfFonts(doc) {
    const out = { head: "helvetica", body: "helvetica" };
    for (const role of ["head", "body"]) {
      const k = FONT[role], d = window.CBBP && CBBP.fontData && CBBP.fontData[k]; if (!d) continue;
      if (!(doc.__cbbsp && doc.__cbbsp[k])) { doc.addFileToVFS(k + ".ttf", d.regular); doc.addFont(k + ".ttf", "CBB-" + k, "normal"); (doc.__cbbsp = doc.__cbbsp || {})[k] = true; }
      out[role] = "CBB-" + k;
    }
    return out;
  }
  let canvasFonts = null;
  async function ensureCanvasFonts() {
    if (canvasFonts) return canvasFonts; await ensureFonts(); canvasFonts = { head: "Helvetica, Arial, sans-serif", body: "Helvetica, Arial, sans-serif" };
    if (window.FontFace) for (const role of ["head", "body"]) {
      const d = window.CBBP && CBBP.fontData && CBBP.fontData[FONT[role]]; if (!d) continue;
      try { const ff = new FontFace("CBBSP-" + FONT[role], "url(data:font/ttf;base64," + d.regular + ")"); await ff.load(); document.fonts.add(ff); canvasFonts[role] = "CBBSP-" + FONT[role] + ", sans-serif"; } catch (e) { /* keep fallback */ }
    }
    return canvasFonts;
  }

  /* ---- the whole book's layout ---- */
  function bookOf(project, st) {
    const b = st.book, name = (project.name && project.name !== "Untitled book") ? project.name : "";
    return { title: b.frontTitle !== false, copyright: b.frontCopy !== false, backs: b.backs !== false, pad: b.pad !== false, minPages: K().MIN_PAGES, titleText: b.titleText || name, sub: b.subtitle || "", author: b.author || "", copyText: b.copyText != null ? b.copyText : defaultCopy(b, name) };
  }
  function defaultCopy(b, name) {
    const y = new Date().getFullYear(), who = (b && b.author) || "the author";
    return [(name || "Colouring book"), "", "Copyright " + y + " " + who + ". All rights reserved.", "", "No part of this book may be reproduced, stored or shared in any form without written permission from the author, except for brief quotations in reviews.", "", "First edition " + y + "."].join("\n");
  }
  function layout(project, st) {
    const trim = K().trimById(project.trimId), bleed = !!project.bleed, book = bookOf(project, st);
    const seq = C.sequence(st.pages, book), n = seq.length;
    const boxFor = (i) => C.boxes(trim, bleed, i, n, st.book.margin == null ? 0.5 : st.book.margin, K());
    return { trim, bleed, book, seq, count: n, sheet: K().sheetSize(trim, bleed), boxFor, project, st };
  }

  /* ---- front pages (one drawing routine, two surfaces: jsPDF and canvas) ---- */
  function drawFront(T, type, L, i) {
    const bx = L.boxFor(i), tr = bx.trim, cx = tr.x + tr.w / 2, bk = L.book;
    if (type === "title") {
      let y = tr.y + tr.h * 0.3; const size = Math.min(42, 14 + 150 / Math.max(6, (bk.titleText || "").length) * 3);
      for (const ln of T.wrap(bk.titleText || "My Colouring Book", tr.w - 1.4, size, "head")) { T.text(ln, cx, y, { size, font: "head", align: "center", color: "#2C2A7A" }); y += size * 1.25 / 72; }
      if (bk.sub) { y += 0.2; for (const ln of T.wrap(bk.sub, tr.w - 1.6, 16, "body")) { T.text(ln, cx, y, { size: 16, font: "body", align: "center", color: "#444444" }); y += 16 * 1.4 / 72; } }
      if (bk.author) T.text(bk.author, cx, tr.y + tr.h * 0.86, { size: 14, font: "body", align: "center", color: "#2C2A7A" });
    } else if (type === "copyright") {
      let y = tr.y + tr.h * 0.6; const x = bx.safe.x;
      String(bk.copyText || "").split("\n").forEach((raw, k) => { if (!raw.trim()) { y += 10 * 0.9 / 72; return; } for (const ln of T.wrap(raw, bx.safe.w, 10, "body")) { T.text(ln, x, y, { size: k === 0 ? 11 : 10, font: "body", align: "left", color: "#333333" }); y += 10 * 1.45 / 72; } });
    }
  }
  /* The embedded fonts only hold basic Latin plus a few marks. A character they lack makes jsPDF drop the rest of the line, so swap or drop them first. */
  const KEEP_BODY = /[\u00B7\u00E9\u2013\u2014\u2018\u2019\u201C\u201D\u2022\u2026]/;
  function safeText(str, role) {
    let t = String(str == null ? "" : str).replace(/\u00A9/g, "(c)").replace(/\u00AE/g, "(R)").replace(/\u2122/g, "(TM)").replace(/\u00A0/g, " ");
    if (role === "head") t = t.replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2013\u2014]/g, "-").replace(/\u2026/g, "...");
    return t.replace(/[^\u0000-\u007E]/g, (c) => (role !== "head" && KEEP_BODY.test(c)) || (role === "head" && /[\u2605\u2665]/.test(c)) ? c : "");
  }
  function pdfSurface(doc, fonts) {
    const hex = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
    return {
      text(str, x, y, o) { const c = hex(o.color || "#000000"); doc.setTextColor(c[0], c[1], c[2]); doc.setFont(fonts[o.font] || "helvetica", "normal"); doc.setFontSize(o.size); doc.text(safeText(str, o.font), x * 72, y * 72, { align: o.align || "left", baseline: "alphabetic" }); },
      wrap(str, w, size, role) { doc.setFont(fonts[role] || "helvetica", "normal"); doc.setFontSize(size); return doc.splitTextToSize(safeText(str, role), w * 72); }
    };
  }
  function canvasSurface(ctx, fonts, scale) {
    return {
      text(str, x, y, o) { ctx.fillStyle = o.color || "#000"; ctx.font = `${o.size * scale / 72}px ${fonts[o.font]}`; ctx.textAlign = o.align || "left"; ctx.textBaseline = "alphabetic"; ctx.fillText(str, x * scale, y * scale); },
      wrap(str, w, size, role) {
        ctx.font = `${size * scale / 72}px ${fonts[role]}`; const words = String(str).split(/\s+/), lines = []; let cur = "";
        for (const wd of words) { const t = cur ? cur + " " + wd : wd; if (cur && ctx.measureText(t).width > w * scale) { lines.push(cur); cur = wd; } else cur = t; }
        if (cur) lines.push(cur); return lines;
      }
    };
  }

  /* ---- one artwork, placed ---- */
  function artInfo(page) {
    const m = C.measure(page.svg); if (!m) return null;
    return { m, w: m.w, h: m.h };
  }
  function placedSvg(page, L, i) {
    const a = artInfo(page); if (!a) return null;
    const pl = C.place(a, page, L.boxFor(i)), r = C.rotated(page.svg, a.m.vb, pl.rot);
    return { pl, vb: r.vb, text: r.text };
  }
  async function drawVector(doc, page, L, i, holder) {
    const ps = placedSvg(page, L, i); if (!ps) return false;
    const pl = ps.pl, wU = pl.ew * 72, hU = pl.eh * 72;
    const svgText = C.forRender(ps.text, ps.vb, wU, hU);
    const parsed = new DOMParser().parseFromString(svgText, "image/svg+xml");
    if (parsed.querySelector("parsererror")) return false;
    const el = document.importNode(parsed.documentElement, true);
    el.querySelectorAll("script,foreignObject").forEach(n => n.remove());
    holder.innerHTML = ""; holder.appendChild(el);
    await doc.svg(el, { x: (pl.cx - pl.ew / 2) * 72, y: (pl.cy - pl.eh / 2) * 72, width: wU, height: hU });
    holder.innerHTML = ""; return true;
  }
  function loadImg(src) { return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error("Could not draw an SVG")); im.src = src; }); }
  /* draw a page's art onto ctx (scale = px per inch) */
  async function drawRaster(ctx, page, L, i, scale) {
    const ps = placedSvg(page, L, i); if (!ps) return false;
    const pl = ps.pl, svgText = C.forRender(ps.text, ps.vb, Math.round(pl.ew * scale), Math.round(pl.eh * scale));
    const url = URL.createObjectURL(new Blob([svgText], { type: "image/svg+xml" }));
    try { const im = await loadImg(url); ctx.drawImage(im, (pl.cx - pl.ew / 2) * scale, (pl.cy - pl.eh / 2) * scale, pl.ew * scale, pl.eh * scale); } finally { URL.revokeObjectURL(url); }
    return true;
  }

  /* ---- overlays: other modules (page corners) add small things on top of any page ----
     CBB.SvgPagesOverlays.push((L, i) => [ {type:"svg", svg, x, y, w, h, anchor:"br"|"bl"|"c"} | {type:"text", text, x, y, size, font:"body"|"head", align, color} ]) */
  CBB.SvgPagesOverlays = CBB.SvgPagesOverlays || [];
  function overlaysFor(L, i) { const out = []; for (const f of CBB.SvgPagesOverlays) { try { const r = f(L, i); if (r && r.length) out.push(...r); } catch (e) { console.warn("overlay failed", e); } } return out; }
  function fitBox(svgText, it) {
    const m = C.measure(svgText); if (!m) return null;
    const s = Math.min(it.w / m.aspect, it.h), w = s * m.aspect, h = s;
    const x = it.anchor === "bl" ? it.x : it.anchor === "br" ? it.x + it.w - w : it.x + (it.w - w) / 2, y = it.anchor === "bl" || it.anchor === "br" ? it.y + it.h - h : it.y + (it.h - h) / 2;
    return { m, x, y, w, h };
  }
  async function drawOverlayVector(doc, it, holder, T) {
    if (it.type === "text") return T.text(it.text, it.x, it.y, it);
    const f = fitBox(it.svg, it); if (!f) return;
    const parsed = new DOMParser().parseFromString(C.forRender(it.svg, f.m.vb, f.w * 72, f.h * 72), "image/svg+xml"); if (parsed.querySelector("parsererror")) return;
    const el = document.importNode(parsed.documentElement, true); el.querySelectorAll("script,foreignObject").forEach(n => n.remove());
    holder.innerHTML = ""; holder.appendChild(el);
    await doc.svg(el, { x: f.x * 72, y: f.y * 72, width: f.w * 72, height: f.h * 72 }); holder.innerHTML = "";
  }
  async function drawOverlayRaster(ctx, it, scale, CT) {
    if (it.type === "text") return CT.text(it.text, it.x, it.y, it);
    const f = fitBox(it.svg, it); if (!f) return;
    const url = URL.createObjectURL(new Blob([C.forRender(it.svg, f.m.vb, Math.round(f.w * scale), Math.round(f.h * scale))], { type: "image/svg+xml" }));
    try { const im = await loadImg(url); ctx.drawImage(im, f.x * scale, f.y * scale, f.w * scale, f.h * scale); } finally { URL.revokeObjectURL(url); }
  }

  const wait = () => new Promise(r => setTimeout(r, 0));
  /* mode: "vector" | "raster" (300 DPI pictures, art only; text stays live text) */
  async function exportBookPdf(project, st, opt) {
    opt = opt || {}; const mode = opt.mode || st.book.mode || "vector";
    await ensureVector(); await ensureFonts();
    const L = layout(project, st); if (!st.pages.length) throw new Error("Add some SVG pages first.");
    const JS = window.jspdf.jsPDF, W = L.sheet.w * 72, H = L.sheet.h * 72;
    const doc = new JS({ unit: "pt", format: [W, H], orientation: W > H ? "l" : "p", compress: true });
    doc.setProperties({ title: project.name || "Colouring book", creator: "Cosy Book Builder" });
    const fonts = registerPdfFonts(doc), T = pdfSurface(doc, fonts);
    const holder = document.createElement("div"); holder.style.cssText = "position:absolute;left:-99999px;top:0;visibility:hidden"; document.body.appendChild(holder);
    const problems = [];
    try {
      const cv = mode === "raster" ? document.createElement("canvas") : null;
      if (cv) { cv.width = Math.round(L.sheet.w * DPI); cv.height = Math.round(L.sheet.h * DPI); }
      for (let i = 0; i < L.count; i++) {
        if (i) doc.addPage([W, H], W > H ? "l" : "p");
        const s = L.seq[i]; if (opt.onProgress) opt.onProgress(i + 1, L.count); await wait();
        if (s.type === "title" || s.type === "copyright") drawFront(T, s.type, L, i);
        else if (s.type === "art") {
          let ok = false;
          try {
            if (mode === "raster") {
              const ctx = cv.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height);
              ok = await drawRaster(ctx, s.page, L, i, DPI);
              if (ok) { const CT = canvasSurface(ctx, await ensureCanvasFonts(), DPI); for (const it of overlaysFor(L, i)) await drawOverlayRaster(ctx, it, DPI, CT); }
              if (ok) doc.addImage(cv.toDataURL("image/jpeg", 0.95), "JPEG", 0, 0, W, H, undefined, "FAST");
            } else ok = await drawVector(doc, s.page, L, i, holder);
          } catch (e) { problems.push((s.page.name || "page") + ": " + (e.message || e)); }
          if (!ok && !problems.some(p => p.startsWith(s.page.name + ":"))) problems.push(s.page.name + ": could not read the SVG size");
        }
        if (!(mode === "raster" && s.type === "art")) { try { for (const it of overlaysFor(L, i)) await drawOverlayVector(doc, it, holder, T); } catch (e) { problems.push("page " + (i + 1) + " corner: " + (e.message || e)); } }
      }
    } finally { holder.remove(); }
    const name = C.slug(st.book.titleText || project.name, "colouring-book") + "-interior-" + L.trim.id.replace(".", "_") + "-" + L.count + "p.pdf";
    return { blob: doc.output("blob"), name, pages: L.count, sheet: L.sheet, mode, problems };
  }

  /* one page as a 300 DPI JPEG data URL (for "Use in Interior") */
  async function pageDataUrl(project, st, L, i, fonts) {
    const cv = document.createElement("canvas"); cv.width = Math.round(L.sheet.w * DPI); cv.height = Math.round(L.sheet.h * DPI);
    const ctx = cv.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height);
    const s = L.seq[i];
    if (s.type === "art") await drawRaster(ctx, s.page, L, i, DPI);
    else if (s.type === "title" || s.type === "copyright") drawFront(canvasSurface(ctx, fonts, DPI), s.type, L, i);
    { const CT = canvasSurface(ctx, fonts, DPI); for (const it of overlaysFor(L, i)) await drawOverlayRaster(ctx, it, DPI, CT); }
    return cv.toDataURL("image/jpeg", 0.95);
  }
  async function addToInterior(project, st, onProgress) {
    const L = layout(project, st), fonts = await ensureCanvasFonts(), Bd = CBB.Builder, secs = [];
    for (let i = 0; i < L.count; i++) {
      if (onProgress) onProgress(i + 1, L.count); await wait();
      const s = L.seq[i];
      if (s.type === "art" || s.type === "title" || s.type === "copyright" || overlaysFor(L, i).length) {
        const url = await pageDataUrl(project, st, L, i, fonts);
        secs.push(Bd.newSection("imported", 1, { image: url, imageName: "artboard-" + String(i + 1).padStart(3, "0") + ".jpg", opts: { src: "svgpages" } }));
      } else { const last = secs[secs.length - 1]; if (last && last.type === "blank" && last.opts && last.opts.src === "svgpages") last.count++; else secs.push(Bd.newSection("blank", 1, { variant: "plain", opts: { src: "svgpages" } })); }
    }
    const keep = project.sections.filter(s => !(s.opts && s.opts.src === "svgpages"));
    project.sections.length = 0; project.sections.push(...keep, ...secs);
    return { pages: L.count };
  }

  CBB.SvgPagesExport = { overlaysFor, fitBox, canvasSurface, DPI, layout, bookOf, defaultCopy, drawFront, exportBookPdf, addToInterior, ensureVector, ensureFonts, ensureCanvasFonts, placedSvg, artInfo };
})();
