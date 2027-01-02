/* Planner Maker: interior PDF (8.5 × 11 in, no bleed, black & white) and full-wrap cover PDF.
   Works in the browser and in Node (tests/generate.mjs). */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  const P = (CBB.Planner = CBB.Planner || {});
  const TRIM = { id: "8.5x11", w: 8.5, h: 11 };

  function jsPDFCtor() { const J = window.jspdf && window.jspdf.jsPDF; if (!J) throw new Error("PDF library missing"); return J; }

  function yieldSoon() {
    return new Promise((resolve) => {
      if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => setTimeout(resolve, 0));
      else setTimeout(resolve, 0);
    });
  }

  function pageSlice(pl, part) {
    if (!part || part === "all") return { from: 0, to: pl.pages.length, label: "" };
    const firstLate = pl.pages.findIndex((pg) => pg.month >= 6);
    const split = firstLate < 0 ? pl.pages.length : firstLate;
    if (part === "h1") return { from: 0, to: split, label: "jan-jun" };
    if (part === "h2") return { from: split, to: pl.pages.length, label: "jul-dec" };
    return { from: 0, to: pl.pages.length, label: "" };
  }

  function makeDoc(theme, pl, partLabel) {
    const J = jsPDFCtor(), L = P.Layout;
    const doc = new J({ unit: "in", format: [L.PAGE.w, L.PAGE.h], orientation: "p", compress: true, putOnlyUsedFonts: true });
    const title = `${theme.titleLine || theme.name} ${pl.year} Planner (${pl.edition})${partLabel ? " · " + partLabel : ""}`;
    doc.setProperties({ title, creator: "Cosy Book Builder · Planner Maker" });
    return doc;
  }

  function drawRange(doc, pl, theme, images, from, to, check) {
    const L = P.Layout;
    const base = P.Painters.pdf(doc), p = check ? P.Painters.recorder(base) : base;
    let drawn = 0;
    for (let i = from; i < to; i++) {
      if (drawn) doc.addPage([L.PAGE.w, L.PAGE.h], "p");
      L.renderPage(p, pl, i, { theme, images: images || [] });
      drawn++;
    }
    if (drawn % 2) {
      doc.addPage([L.PAGE.w, L.PAGE.h], "p");
      drawn++;
    }
    return { pages: drawn, issues: p.issues || [] };
  }

  function interior(opt) {
    const L = P.Layout;
    const theme = P.Themes.get(opt.themeId);
    const pl = L.plan(opt);
    const n = pl.pages.length;
    if (n % 2) throw new Error("Page count must be even");
    if (n > CBB.KDP.MAX_PAGES) throw new Error(`Too many pages for KDP (${n} > ${CBB.KDP.MAX_PAGES})`);
    const slice = pageSlice(pl, opt.part);
    const doc = makeDoc(theme, pl, slice.label);
    const drawn = drawRange(doc, pl, theme, opt.images, slice.from, slice.to, opt.check);
    return { doc, pages: drawn.pages, plan: pl, theme, issues: drawn.issues, inside: CBB.KDP.insideMargin(n) + L.GUTTER_EXTRA, part: slice.label };
  }

  async function interiorAsync(opt) {
    const L = P.Layout;
    const theme = P.Themes.get(opt.themeId);
    const pl = opt.plan || L.plan(opt);
    const n = pl.pages.length;
    if (n % 2) throw new Error("Page count must be even");
    if (n > CBB.KDP.MAX_PAGES) throw new Error(`Too many pages for KDP (${n} > ${CBB.KDP.MAX_PAGES})`);
    const slice = pageSlice(pl, opt.part);
    const doc = makeDoc(theme, pl, slice.label);
    const base = P.Painters.pdf(doc), p = opt.check ? P.Painters.recorder(base) : base;
    const total = slice.to - slice.from;
    let drawn = 0;
    const prog = opt.onProgress || function () {};
    prog(0, total, "Starting the planner PDF…");
    await yieldSoon();
    for (let i = slice.from; i < slice.to; i++) {
      if (drawn) doc.addPage([L.PAGE.w, L.PAGE.h], "p");
      L.renderPage(p, pl, i, { theme, images: opt.images || [] });
      drawn++;
      if (drawn === total || drawn % 8 === 0) {
        prog(drawn, total, "Building page " + drawn + " of " + total + "…");
        await yieldSoon();
      }
    }
    if (drawn % 2) {
      doc.addPage([L.PAGE.w, L.PAGE.h], "p");
      drawn++;
    }
    prog(drawn, drawn, "Packing the PDF…");
    await yieldSoon();
    return { doc, pages: drawn, plan: pl, theme, issues: p.issues || [], inside: CBB.KDP.insideMargin(n) + L.GUTTER_EXTRA, part: slice.label };
  }

  function pdfBlob(doc) {
    const buf = doc.output("arraybuffer");
    return new Blob([buf], { type: "application/pdf" });
  }

  function cover(opt) {
    const J = jsPDFCtor(), K = CBB.KDP, T = P.Themes;
    const theme = T.get(opt.themeId), pal = theme.palette, year = opt.year || 2027, pages = opt.pages;
    const daily = opt.edition === "daily";
    const size = K.coverSize(TRIM, pages, "white");
    const W = size.w, H = size.h, B = size.bleed, s = size.spine;
    const doc = new J({ unit: "in", format: [W, H], orientation: W > H ? "l" : "p", compress: true });
    doc.setProperties({ title: `${theme.coverTitle} ${year} cover (${pages} pages)` });
    const p = P.Painters.pdf(doc);
    const bx = B, sx = B + TRIM.w, fx = sx + s, mid = fx + TRIM.w / 2, bmid = bx + TRIM.w / 2;
    p.rect(0, 0, W, H, { fill: pal.secondary, noStroke: true });
    // soft scatter on both panels (kept off the spine and the barcode corner)
    const scatter = theme.slots["colouring.scatter"] || ["star"];
    const spots = [[0.5, 0.55], [7.6, 0.7], [0.4, 4.2], [7.9, 3.6], [0.6, 7.9], [3.9, 0.45], [4.6, 10.55], [0.4, 10.3], [7.8, 7.4], [2.2, 0.5]];
    [[fx, false], [bx, true]].forEach(([ox, back]) => spots.forEach((sp, i) => {
      if (back && sp[0] > 5.5 && sp[1] > 9) return;
      T.drawIcon(p, theme.icons[scatter[i % scatter.length]], { x: ox + sp[0], y: B + sp[1], w: 0.55, h: 0.55 }, { color: "#FFFFFF", w: 1.6 });
    }));
    // front card
    const cw = 6.8, cx = mid - cw / 2;
    p.rect(cx, 1.35, cw, 5.75, { r: 0.35, fill: "#FFFFFF", color: pal.primary, w: 3 });
    p.text(theme.coverTitle, mid, 2.45, { pt: 46, bold: true, align: "center", color: pal.primary });
    p.text(String(year), mid, 4.35, { pt: 116, bold: true, align: "center", color: pal.ink });
    p.text(theme.coverSubtitle || "Planner", mid, 5.25, { pt: 42, bold: true, align: "center", color: pal.primary });
    p.text(daily ? "Daily · Weekly · Monthly" : "Weekly · Monthly", mid, 5.95, { pt: 18, align: "center", color: pal.ink });
    p.text("with 12 colouring pages", mid, 6.55, { pt: 15, align: "center", color: pal.ink });
    T.drawIcon(p, theme.icons.star, { x: cx + 0.3, y: 1.6, w: 0.6, h: 0.6 }, { color: pal.primary, w: 1.8, fillColor: pal.accent });
    T.drawIcon(p, theme.icons.heart, { x: cx + cw - 0.9, y: 1.6, w: 0.6, h: 0.6 }, { color: pal.primary, w: 1.8, fillColor: pal.accent });
    const hero = T.slotIcon(theme, "hero");
    T.drawIcon(p, hero, { x: mid - 1.45, y: 7.25, w: 2.9, h: 2.9 }, { color: pal.ink, w: 3.2, fillColor: "#FFFFFF" });
    T.drawIcon(p, theme.icons.cloud, { x: mid - 3.4, y: 8.0, w: 1.5, h: 1.5 }, { color: pal.primary, w: 2.4, fillColor: "#FFFFFF" });
    T.drawIcon(p, theme.icons.heart, { x: mid + 2.0, y: 8.2, w: 1.2, h: 1.2 }, { color: pal.primary, w: 2.4, fillColor: pal.accent });
    p.rect(mid - 2.9, 10.3, 5.8, 0.5, { r: 0.25, fill: pal.primary, noStroke: true });
    p.text(`8.5 × 11 in · January – December ${year}`.replace("×", "x"), mid, 10.63, { pt: 14, bold: true, align: "center", color: "#FFFFFF" });
    // spine
    p.rect(sx, 0, s, H, { fill: pal.primary, noStroke: true });
    let spineText = null;
    if (pages >= 79 && s > 0.25) {
      spineText = `${theme.coverTitle.toUpperCase()} ${year} PLANNER`;
      let pt = Math.min(20, (s - 0.125) * 72 * 0.72);
      const maxLen = H - 2 * B - 1.0;
      while (pt > 6 && p.textWidth(spineText, pt, true) > maxLen) pt -= 0.5;
      const tw = p.textWidth(spineText, pt, true), cap = pt / 72 * 0.72;
      p.text(spineText, sx + s / 2 - cap / 2, H / 2 - tw / 2, { pt, bold: true, color: "#FFFFFF", angle: -90 });
    }
    // back
    p.rect(bx + 0.85, 1.4, 6.8, 7.1, { r: 0.35, fill: "#FFFFFF", color: pal.primary, w: 2.5 });
    (theme.coverBlurb || []).forEach((l, i) => p.text(l, bmid, 2.15 + i * 0.36, { pt: 14, align: "center", color: pal.ink }));
    const feats = [
      `Year at a glance + ${year + 1} preview`, "12 month spreads with notes & habit tracker",
      `${opt.weeks || 53} week-at-a-glance spreads with priorities & to-dos`,
      daily ? `A page for every day of ${year}: schedule, top 3, mood & water` : "Goals, birthdays, Year in Pixels & contacts",
      daily ? "Goals, birthdays, Year in Pixels & contacts" : "Week starts Monday",
      "12 colouring pages, one opening each month", `8.5 × 11 in · ${pages} pages`.replace("×", "x")
    ];
    const fy = 2.35 + (theme.coverBlurb || []).length * 0.36 + 0.25;
    feats.forEach((f, i) => {
      T.drawIcon(p, theme.icons[scatter[i % scatter.length]], { x: bx + 1.3, y: fy + i * 0.5 - 0.24, w: 0.3, h: 0.3 }, { color: pal.primary, w: 1.4 });
      p.text(f, bx + 1.8, fy + i * 0.5, { pt: 12, color: pal.ink });
    });
    T.drawIcon(p, hero, { x: bx + 1.0, y: 8.85, w: 1.6, h: 1.6 }, { color: pal.ink, w: 2.4, fillColor: "#FFFFFF" });
    // barcode zone (KDP prints its barcode here): x 6.375–8.375, y 9.675–10.875 from the back trim — left clear.
    return { doc, size, spineText, barcodeZone: { x: bx + TRIM.w - 0.25 - 2, y: B + TRIM.h - 0.25 - 1.2, w: 2, h: 1.2 } };
  }

  P.Build = { TRIM, interior, interiorAsync, pdfBlob, cover, pageSlice };
})();
