/* Exports from the designer canvas: full-wrap PDF, 300 DPI PNG, front-only JPG (print size or Kindle ebook 1.6:1). */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  const D = 300;

  /* Render a region (inches) of the fabric canvas into a plain <canvas> at 300 DPI. */
  function flatten(canvas, spec, regionIn, ctrl) {
    ctrl.beforeExport();
    const vpt = canvas.viewportTransform.slice();
    try {
      canvas.setViewportTransform([1, 0, 0, 1, 0, 0]);
      const r = regionIn || { x: 0, y: 0, w: spec.W, h: spec.H };
      const left = Math.round(r.x * D), top = Math.round(r.y * D), w = Math.round(r.w * D), h = Math.round(r.h * D);
      const flat = canvas.toCanvasElement(1, { left, top, width: w, height: h });
      /* flatten onto white so transparent areas never turn black in a JPEG */
      const out = document.createElement("canvas"); out.width = w; out.height = h;
      const ctx = out.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h); ctx.drawImage(flat, 0, 0);
      return out;
    } finally { canvas.setViewportTransform(vpt); ctrl.afterExport(); canvas.requestRenderAll(); }
  }
  const toBlob = (c, type, q) => new Promise(res => c.toBlob(res, type, q));

  async function png(canvas, spec, ctrl) {
    const c = flatten(canvas, spec, null, ctrl);
    return CBB.CoverStore.tagPng(await toBlob(c, "image/png"), D);
  }
  async function pdf(canvas, spec, ctrl) {
    const J = window.jspdf && window.jspdf.jsPDF;
    if (!J) throw new Error("PDF library not loaded");
    const c = flatten(canvas, spec, null, ctrl);
    const url = c.toDataURL("image/jpeg", 0.95);
    const doc = new J({ unit: "in", format: [spec.W, spec.H], orientation: spec.W > spec.H ? "landscape" : "portrait", compress: true });
    doc.setProperties({ title: "Book cover " + spec.pages + " pages", creator: "Cosy Book Builder" });
    doc.addImage(url, "JPEG", 0, 0, spec.W, spec.H, undefined, "FAST");
    return doc.output("blob");
  }
  /* mode: "print" (front trim at 300 DPI) or "ebook" (1600 x 2560, ratio 1.6:1, centre crop of the front) */
  async function frontJpg(canvas, spec, ctrl, mode) {
    const p = spec.front;
    const c = flatten(canvas, spec, p, ctrl);
    let outC = c, note = "";
    if (mode === "ebook") {
      const W = 1600, H = 2560, ratio = W / H;
      const sr = c.width / c.height;
      let sx = 0, sy = 0, sw = c.width, sh = c.height;
      if (sr > ratio) { sw = c.height * ratio; sx = (c.width - sw) / 2; } else { sh = c.width / ratio; sy = (c.height - sh) / 2; }
      const crop = Math.abs(1 - sr / ratio);
      if (crop > 0.01) note = `Trimmed ${(crop * 100).toFixed(0)}% from the ${sr > ratio ? "sides" : "top and bottom"} to reach the 1.6:1 Kindle ratio.`;
      outC = document.createElement("canvas"); outC.width = W; outC.height = H;
      const x = outC.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(c, sx, sy, sw, sh, 0, 0, W, H);
    }
    return { blob: await CBB.CoverStore.tagJpeg(await toBlob(outC, "image/jpeg", 0.92), D), note, w: outC.width, h: outC.height };
  }
  CBB.CoverExport = { png, pdf, frontJpg, flatten };
})();
