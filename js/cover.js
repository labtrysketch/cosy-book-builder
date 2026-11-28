/* Cover size readout and a downloadable 300 dpi template PNG with guides. */
(() => {
  const CBB = (window.CBB = window.CBB || {});

  function drawTemplate(canvas, cover, dpi) {
    const K = CBB.KDP;
    const w = K.px(cover.w, dpi), h = K.px(cover.h, dpi);
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext("2d");
    const s = dpi; /* px per inch */
    const b = cover.bleed, tw = cover.trimW, th = cover.trimH, sp = cover.spine;
    const backX = b, spineX = b + tw, frontX = b + tw + sp, trimBottom = b + th;

    ctx.fillStyle = "#F4F7FB";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(backX * s, b * s, tw * s, th * s);
    ctx.fillRect(frontX * s, b * s, tw * s, th * s);
    ctx.fillStyle = "#E4ECF8";
    ctx.fillRect(spineX * s, b * s, Math.max(1, sp * s), th * s);

    const ink = "#1557C0", mute = "#5B6490", bleedC = "#B4233A";
    function line(x1, y1, x2, y2, color, width, dash) {
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.setLineDash(dash || []);
      ctx.moveTo(x1 * s, y1 * s);
      ctx.lineTo(x2 * s, y2 * s);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    function rect(x, y, rw, rh, color, width, dash) {
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.setLineDash(dash || []);
      ctx.strokeRect(x * s, y * s, rw * s, rh * s);
      ctx.setLineDash([]);
    }
    function label(text, x, y, size, color, align) {
      ctx.fillStyle = color || mute;
      ctx.font = `600 ${size}px "Avenir Next", Nunito, sans-serif`;
      ctx.textAlign = align || "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, x * s, y * s);
    }

    /* Bleed edge */
    rect(0, 0, cover.w, cover.h, bleedC, 2, [6, 4]);
    /* Trim */
    line(backX, b, backX + tw * 2 + sp, b, ink, 2);
    line(backX, trimBottom, backX + tw * 2 + sp, trimBottom, ink, 2);
    line(backX, b, backX, trimBottom, ink, 2);
    line(frontX + tw, b, frontX + tw, trimBottom, ink, 2);
    /* Spine folds */
    line(spineX, b, spineX, trimBottom, ink, 2);
    line(frontX, b, frontX, trimBottom, ink, 2);

    /* Safe area 0.125in inside trim on each panel */
    const safe = 0.125;
    rect(backX + safe, b + safe, tw - safe * 2, th - safe * 2, "#8A96B0", 1, [8, 6]);
    if (sp > 0.05) rect(spineX + 0.0625, b + safe, Math.max(0.01, sp - 0.125), th - safe * 2, "#8A96B0", 1, [8, 6]);
    rect(frontX + safe, b + safe, tw - safe * 2, th - safe * 2, "#8A96B0", 1, [8, 6]);

    /* Barcode box: 2 x 1.2 in, 0.25 in from bottom trim and from the spine fold, on the back cover. */
    const bw = 2, bh = 1.2, gap = 0.25;
    const bx = spineX - gap - bw, by = trimBottom - gap - bh;
    rect(bx, by, bw, bh, "#2C2A7A", 1.5);
    label("Barcode (KDP adds this)", bx + bw / 2, by + bh / 2, Math.max(10, Math.round(0.14 * dpi)), "#2C2A7A");

    const midY = b + th * 0.42;
    label("BACK COVER", backX + tw / 2, midY, Math.max(16, Math.round(0.28 * dpi)), ink);
    label("FRONT COVER", frontX + tw / 2, midY, Math.max(16, Math.round(0.28 * dpi)), ink);
    if (sp * s > 14) {
      ctx.save();
      ctx.translate((spineX + sp / 2) * s, (b + th / 2) * s);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = ink;
      ctx.font = `600 ${Math.max(10, Math.round(0.14 * dpi))}px "Avenir Next", Nunito, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("SPINE", 0, 0);
      ctx.restore();
    } else {
      label("SPINE", spineX + sp / 2, b - 0.07, 10, ink);
    }
    label("Bleed 0.125 in", cover.w / 2, 0.06, Math.max(9, Math.round(0.1 * dpi)), bleedC);
    label("Trim", backX + 0.35, b + 0.08, Math.max(9, Math.round(0.1 * dpi)), ink);
  }

  function render(cover, dpi) {
    const canvas = document.createElement("canvas");
    drawTemplate(canvas, cover, dpi);
    return canvas;
  }

  function toBlob(canvas) {
    return new Promise((resolve, reject) => {
      canvas.toBlob(b => b ? resolve(b) : reject(new Error("Cover PNG failed")), "image/png");
    });
  }

  CBB.Cover = { drawTemplate, render, toBlob };
})();
