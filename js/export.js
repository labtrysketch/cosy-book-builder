/* Preview painters and print-ready interior PDF (true trim/bleed size, inches). */
(() => {
  const CBB = (window.CBB = window.CBB || {});

  function hexRgb(hex) {
    const h = (hex || "#000000").replace("#", "");
    const n = h.length === 3 ? h.split("").map(c => c + c).join("") : h;
    return { r: parseInt(n.slice(0, 2), 16) || 0, g: parseInt(n.slice(2, 4), 16) || 0, b: parseInt(n.slice(4, 6), 16) || 0 };
  }

  function canvasPainter(ctx, scale) {
    return {
      line(x1, y1, x2, y2, color, width) {
        ctx.beginPath();
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(0.6, width * scale);
        ctx.moveTo(x1 * scale, y1 * scale);
        ctx.lineTo(x2 * scale, y2 * scale);
        ctx.stroke();
      },
      dot(x, y, r, color) {
        ctx.beginPath();
        ctx.fillStyle = color;
        ctx.arc(x * scale, y * scale, Math.max(0.7, r * scale), 0, Math.PI * 2);
        ctx.fill();
      },
      rect(x, y, w, h, color, width) {
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(0.6, width * scale);
        ctx.strokeRect(x * scale, y * scale, w * scale, h * scale);
      },
      text(str, x, y, opt) {
        const pt = (opt && opt.pt) || 11;
        ctx.fillStyle = (opt && opt.color) || "#2C2A7A";
        ctx.font = `${pt * (scale / 72)}px "Avenir Next", Nunito, sans-serif`;
        ctx.textAlign = (opt && opt.align) || "left";
        ctx.textBaseline = "alphabetic";
        ctx.fillText(str, x * scale, y * scale);
      },
      imageContain(img, x, y, w, h) {
        if (!img) return;
        const ir = img.width / img.height, br = w / h;
        let dw = w, dh = h, dx = x, dy = y;
        if (ir > br) { dh = w / ir; dy = y + (h - dh) / 2; }
        else { dw = h * ir; dx = x + (w - dw) / 2; }
        ctx.drawImage(img, dx * scale, dy * scale, dw * scale, dh * scale);
      }
    };
  }

  function pdfPainter(doc) {
    return {
      line(x1, y1, x2, y2, color, width) {
        const c = hexRgb(color);
        doc.setDrawColor(c.r, c.g, c.b);
        doc.setLineWidth(width);
        doc.line(x1, y1, x2, y2);
      },
      dot(x, y, r, color) {
        const c = hexRgb(color);
        doc.setFillColor(c.r, c.g, c.b);
        doc.circle(x, y, r, "F");
      },
      rect(x, y, w, h, color, width) {
        const c = hexRgb(color);
        doc.setDrawColor(c.r, c.g, c.b);
        doc.setLineWidth(width);
        doc.rect(x, y, w, h);
      },
      text(str, x, y, opt) {
        const c = hexRgb((opt && opt.color) || "#2C2A7A");
        doc.setTextColor(c.r, c.g, c.b);
        doc.setFont("helvetica", "normal");
        doc.setFontSize((opt && opt.pt) || 11);
        doc.text(str, x, y, { align: (opt && opt.align) || "left", baseline: "alphabetic" });
      },
      imageContain(img, x, y, w, h) {
        if (!img) return;
        const ir = img.width / img.height, br = w / h;
        let dw = w, dh = h, dx = x, dy = y;
        if (ir > br) { dh = w / ir; dy = y + (h - dh) / 2; }
        else { dw = h * ir; dx = x + (w - dw) / 2; }
        const fmt = (img._cbbFmt) || "PNG";
        try { doc.addImage(img, fmt, dx, dy, dw, dh); } catch (e) { /* skip a bad image rather than fail the file */ }
      }
    };
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => reject(new Error("Could not load an image"));
      im.src = src;
    });
  }

  async function exportPdf(state) {
    const JS = window.jspdf && window.jspdf.jsPDF;
    if (!JS) throw new Error("PDF library missing");
    const K = CBB.KDP, B = CBB.Builder, T = CBB.Templates;
    const trim = K.trimById(state.trimId);
    const pages = B.pageCount(state.sections);
    if (!pages) throw new Error("Add some pages first.");
    const sheet = K.sheetSize(trim, state.bleed);
    const doc = new JS({ unit: "in", format: [sheet.w, sheet.h], compress: true, hotfixes: ["px_scaling"] });
    const painter = pdfPainter(doc);
    const cache = new Map();
    for (let i = 0; i < pages; i++) {
      if (i) doc.addPage([sheet.w, sheet.h]);
      const at = B.pageAt(state.sections, i);
      const m = K.pageMargins(i, pages, state.bleed);
      const box = K.contentBox(sheet, m);
      if (at && at.section.image && !cache.has(at.section.id)) {
        try {
          const im = await loadImage(at.section.image);
          im._cbbFmt = (at.section.imageName || "").toLowerCase().endsWith(".jpg") || (at.section.image || "").startsWith("data:image/jpeg") ? "JPEG" : "PNG";
          cache.set(at.section.id, im);
        } catch (e) { cache.set(at.section.id, null); }
      }
      const opt = at ? {
        spacing: at.section.spacing, color: at.section.color,
        image: cache.get(at.section.id) || null, variant: at.section.variant,
        opts: at.section.opts || {}, sheet, margins: m, pageIndex: i, pageCount: pages
      } : { sheet, pageIndex: i, pageCount: pages };
      const draw = (CBB.Generators && CBB.Generators.draw) || T.draw;
      draw(painter, at ? at.section.type : "blank", box, opt);
    }
    const name = `cosy-interior-${trim.id}-${pages}p.pdf`;
    doc.save(name);
    return { name, pages, sheet };
  }

  CBB.Export = { canvasPainter, pdfPainter, exportPdf, loadImage };
})();
