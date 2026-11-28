/* Cover template: draws KDP guide layout (bleed/wrap, trim, safe zone, spine, hinge, barcode) onto a canvas
   at any scale or into a jsPDF page at exact size. */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  const K = () => CBB.CoverKDP;
  const COL = {
    margin: "#F8C9D4", safe: "#FFFFFF", spine: "#D7F4F6", spineMargin: "#F8C9D4", hinge: "#D9D4F3",
    barcode: "#FFE08A", trim: "#111111", fold: "#1557C0", safeLine: "#0F9D6E", text: "#2C2A7A", dim: "#5B6490"
  };

  /* Canvas adapter: units are inches, scale = pixels per inch. */
  function canvasG(ctx, scale) {
    return {
      rect(x, y, w, h, o = {}) {
        if (o.fill) { ctx.fillStyle = o.fill; ctx.fillRect(x * scale, y * scale, w * scale, h * scale); }
        if (o.stroke) {
          ctx.save(); ctx.strokeStyle = o.stroke; ctx.lineWidth = (o.lw || 0.01) * scale;
          ctx.setLineDash((o.dash || []).map(d => d * scale));
          ctx.strokeRect(x * scale, y * scale, w * scale, h * scale); ctx.restore();
        }
      },
      line(x1, y1, x2, y2, o = {}) {
        ctx.save(); ctx.strokeStyle = o.stroke || "#000"; ctx.lineWidth = (o.lw || 0.01) * scale;
        ctx.setLineDash((o.dash || []).map(d => d * scale));
        ctx.beginPath(); ctx.moveTo(x1 * scale, y1 * scale); ctx.lineTo(x2 * scale, y2 * scale); ctx.stroke(); ctx.restore();
      },
      text(s, x, y, o = {}) {
        ctx.save(); ctx.fillStyle = o.color || "#000";
        ctx.font = `${o.bold ? "700" : "500"} ${(o.size || 0.15) * scale}px "Helvetica Neue", Arial, sans-serif`;
        ctx.textAlign = o.align || "left"; ctx.textBaseline = "middle";
        ctx.translate(x * scale, y * scale); if (o.angle) ctx.rotate(-o.angle * Math.PI / 180);
        ctx.fillText(s, 0, 0); ctx.restore();
      }
    };
  }
  /* jsPDF adapter: document unit is inches. */
  function pdfG(doc) {
    const hex = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
    return {
      rect(x, y, w, h, o = {}) {
        if (o.fill) { doc.setFillColor(...hex(o.fill)); doc.rect(x, y, w, h, "F"); }
        if (o.stroke) {
          doc.setDrawColor(...hex(o.stroke)); doc.setLineWidth(o.lw || 0.01);
          doc.setLineDashPattern(o.dash && o.dash.length ? o.dash : [], 0); doc.rect(x, y, w, h, "S"); doc.setLineDashPattern([], 0);
        }
      },
      line(x1, y1, x2, y2, o = {}) {
        doc.setDrawColor(...hex(o.stroke || "#000000")); doc.setLineWidth(o.lw || 0.01);
        doc.setLineDashPattern(o.dash && o.dash.length ? o.dash : [], 0); doc.line(x1, y1, x2, y2); doc.setLineDashPattern([], 0);
      },
      text(s, x, y, o = {}) {
        doc.setTextColor(...hex(o.color || "#000000")); doc.setFont("helvetica", o.bold ? "bold" : "normal");
        doc.setFontSize((o.size || 0.15) * 72);
        const opt = { align: o.align || "left", baseline: "middle" };
        if (o.angle) opt.angle = o.angle;
        doc.text(s, x, y, opt);
      }
    };
  }

  /* Draw the whole template in inches. opts: {units, title, labels} */
  function draw(g, spec, opts = {}) {
    const KK = K(), units = opts.units || "in";
    const { W, H, back, front, spineRect: sp, backSafe, frontSafe, spineSafe, barcode, hinges } = spec;
    const hc = spec.binding === "hardcover";
    const lw = 0.012;
    const f = v => KK.fmt(v, units);
    g.rect(0, 0, W, H, { fill: COL.margin });
    g.rect(sp.x, 0, sp.w, H, { fill: COL.spineMargin });
    [back, front].forEach(p => g.rect(p.x, p.y, p.w, p.h, { fill: COL.margin }));
    (hinges || []).forEach(h => g.rect(h.x, h.y, h.w, h.h, { fill: COL.hinge }));
    [backSafe, frontSafe].forEach(s => g.rect(s.x, s.y, s.w, s.h, { fill: COL.safe }));
    if (spineSafe) g.rect(spineSafe.x, spineSafe.y, spineSafe.w, spineSafe.h, { fill: spec.spineTextAllowed ? COL.safe : COL.spine });
    if (!spineSafe) g.rect(sp.x, back.y, sp.w, back.h, { fill: COL.spine });
    g.rect(barcode.x, barcode.y, barcode.w, barcode.h, { fill: COL.barcode, stroke: "#C9A400", lw });
    /* trim / board edges */
    [back, front].forEach(p => g.rect(p.x, p.y, p.w, p.h, { stroke: COL.trim, lw }));
    [backSafe, frontSafe].forEach(s => g.rect(s.x, s.y, s.w, s.h, { stroke: COL.safeLine, lw: 0.006, dash: [0.06, 0.04] }));
    if (spineSafe) g.rect(spineSafe.x, spineSafe.y, spineSafe.w, spineSafe.h, { stroke: COL.safeLine, lw: 0.006, dash: [0.04, 0.03] });
    /* spine folds */
    [sp.x, sp.x + sp.w].forEach(x => {
      g.line(x, 0, x, H, { stroke: "#FFFFFF", lw: 0.02 });
      g.line(x, 0, x, H, { stroke: COL.fold, lw: 0.014, dash: [0.12, 0.06] });
    });
    g.rect(0, 0, W, H, { stroke: "#B4233A", lw: 0.01 });

    const small = Math.max(0.1, Math.min(0.2, W / 70));
    const frontIsLeft = front.x < back.x;
    const cx = p => p.x + p.w / 2;
    g.text(frontIsLeft ? "BACK COVER" : "BACK COVER", cx(back), back.y + back.h * 0.42, { size: small * 1.5, bold: true, color: COL.dim, align: "center" });
    g.text("Trim " + f(spec.trimW) + " × " + f(spec.trimH), cx(back), back.y + back.h * 0.42 + small * 1.5, { size: small, color: COL.dim, align: "center" });
    g.text("FRONT COVER", cx(front), front.y + front.h * 0.42, { size: small * 1.5, bold: true, color: COL.dim, align: "center" });
    g.text("Trim " + f(spec.trimW) + " × " + f(spec.trimH), cx(front), front.y + front.h * 0.42 + small * 1.5, { size: small, color: COL.dim, align: "center" });
    g.text("Barcode area", cx(barcode), barcode.y + barcode.h / 2 - small * 0.6, { size: small, bold: true, color: "#7A5C00", align: "center" });
    g.text(f(2) + " × " + f(1.2), cx(barcode), barcode.y + barcode.h / 2 + small * 0.8, { size: small * 0.9, color: "#7A5C00", align: "center" });
    if (sp.w > 0.25) {
      g.text("SPINE " + f(spec.spine), cx(sp), H / 2, { size: Math.min(small * 1.2, sp.w * 0.5), bold: true, color: COL.text, align: "center", angle: 90 });
    } else {
      g.text("Spine " + f(spec.spine), cx(sp), H / 2, { size: Math.min(small, Math.max(sp.w * 0.7, 0.06)), color: COL.text, align: "center", angle: 90 });
    }
    if (!spec.spineTextAllowed) g.text("no spine text under " + KK.MIN_SPINE_TEXT_PAGES + " pages", cx(sp), H * 0.2, { size: Math.min(small * 0.7, Math.max(sp.w * 0.6, 0.05)), color: "#B4233A", align: "center", angle: 90 });
    /* outer-edge labels */
    const edge = hc ? "Wrap " + f(spec.wrap) + ": background only, folds inside" : "Bleed " + f(spec.bleed) + ": extend background here";
    g.text(edge, W / 2, (hc ? spec.wrap : spec.bleed) / 2, { size: Math.min(small * 0.8, (hc ? spec.wrap : spec.bleed) * 0.7), color: "#8A2A44", align: "center" });
    if (hc) (hinges || []).forEach((h, i) => g.text("hinge", h.x + h.w / 2, back.y + back.h * 0.78, { size: small * 0.8, color: "#4B3FA0", align: "center", angle: 90 }));
  }

  function caption(spec, units) {
    const KK = K();
    const kind = spec.binding === "hardcover" ? "Hardcover" : "Paperback";
    return `KDP ${kind} cover template · trim ${KK.fmt(spec.trimW, units)} × ${KK.fmt(spec.trimH, units)} · ${spec.pages} pages · ${spec.paper.label} · full cover ${KK.fmt(spec.W, units)} × ${KK.fmt(spec.H, units)}`;
  }

  function toCanvas(spec, dpi, units) {
    const c = document.createElement("canvas");
    c.width = Math.round(spec.W * dpi); c.height = Math.round(spec.H * dpi);
    const ctx = c.getContext("2d");
    draw(canvasG(ctx, dpi), spec, { units });
    return c;
  }
  function paintPreview(canvas, spec, maxW, units) {
    const scale = Math.min(maxW / spec.W, 520 / spec.H);
    canvas.width = Math.round(spec.W * scale); canvas.height = Math.round(spec.H * scale);
    draw(canvasG(canvas.getContext("2d"), scale), spec, { units });
  }
  async function pngBlob(spec, units) {
    const c = toCanvas(spec, spec.dpi, units);
    const blob = await new Promise(res => c.toBlob(res, "image/png"));
    return CBB.CoverStore ? CBB.CoverStore.tagPng(blob, spec.dpi) : blob;
  }
  function pdfDoc(spec, units) {
    const J = window.jspdf && window.jspdf.jsPDF;
    if (!J) throw new Error("PDF library not loaded");
    const doc = new J({ unit: "in", format: [spec.W, spec.H], orientation: spec.W > spec.H ? "landscape" : "portrait", compress: true });
    doc.setProperties({ title: caption(spec, units), creator: "Cosy Book Builder" });
    draw(pdfG(doc), spec, { units });
    return doc;
  }
  function pdfBlob(spec, units) { return pdfDoc(spec, units).output("blob"); }
  function fileStem(spec) {
    const KK = K();
    return `kdp-${spec.binding}-cover-template-${KK.round(spec.trimW, 3)}x${KK.round(spec.trimH, 3)}-${spec.pages}p-${spec.paper.id}`;
  }

  CBB.CoverTemplate = { draw, canvasG, pdfG, toCanvas, paintPreview, pngBlob, pdfDoc, pdfBlob, caption, fileStem, COL };
})();
