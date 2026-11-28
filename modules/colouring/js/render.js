/* Renders colouring-book pages to canvases (art pages with clean-up, front matter, back-of-page extras). */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  const C = () => CBB.Cleanup, L = () => CBB.ColouringLayout;
  const FONT = '"Fredoka", "Arial Rounded MT Bold", "Avenir Next", Arial, sans-serif';
  const HAND = '"Patrick Hand", "Comic Sans MS", Arial, sans-serif';

  let fontsLinked = false;
  function loadFonts() {
    if (fontsLinked) return; fontsLinked = true;
    ["Fredoka:wght@400;700", "Patrick+Hand"].forEach(f => { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "https://fonts.googleapis.com/css2?family=" + f + "&display=swap"; document.head.appendChild(l); });
  }
  function ensureFonts() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    return Promise.race([Promise.all([document.fonts.load('700 40px "Fredoka"', "Aa"), document.fonts.load('400 40px "Patrick Hand"', "Aa")]).catch(() => {}), new Promise(r => setTimeout(r, 2500))]);
  }

  function newCanvas(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); return c; }
  function fitText(ctx, text, maxW, size, family, weight) {
    let s = size; ctx.font = `${weight || 700} ${s}px ${family}`;
    while (ctx.measureText(text).width > maxW && s > 8) { s -= 2; ctx.font = `${weight || 700} ${s}px ${family}`; }
    return s;
  }
  function wrapLines(ctx, text, maxW) {
    const words = String(text).split(/\s+/), lines = []; let cur = "";
    for (const w of words) { const t = cur ? cur + " " + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
    if (cur) lines.push(cur); return lines;
  }
  function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function star(ctx, cx, cy, r) { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; ctx.lineTo(cx + rr * Math.cos(a), cy + rr * Math.sin(a)); } ctx.closePath(); }

  /* ---- front matter and extras (all black line work on white, so they colour well too) ---- */
  function drawTitle(ctx, W, H, box, dpi, f) {
    const cx = box.x + box.w / 2; ctx.fillStyle = "#111"; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
    const lw = Math.max(2, dpi / 60); ctx.strokeStyle = "#111"; ctx.lineWidth = lw; ctx.lineJoin = "round";
    roundRect(ctx, box.x, box.y + box.h * 0.1, box.w, box.h * 0.8, dpi * 0.4); ctx.stroke();
    roundRect(ctx, box.x + dpi * 0.12, box.y + box.h * 0.1 + dpi * 0.12, box.w - dpi * 0.24, box.h * 0.8 - dpi * 0.24, dpi * 0.3); ctx.stroke();
    const size = fitText(ctx, f.titleText || "My Colouring Book", box.w * 0.78, dpi * 0.9, FONT, 700);
    const lines = wrapLines(ctx, f.titleText || "My Colouring Book", box.w * 0.78);
    let y = box.y + box.h * 0.4 - (lines.length - 1) * size * 0.55;
    ctx.font = `700 ${size}px ${FONT}`; lines.forEach(l => { ctx.fillText(l, cx, y); y += size * 1.1; });
    for (let i = -2; i <= 2; i++) { star(ctx, cx + i * dpi * 0.45, y + dpi * 0.05, i === 0 ? dpi * 0.2 : dpi * 0.12); ctx.stroke(); }
    if (f.subtitle) { ctx.font = `400 ${dpi * 0.3}px ${HAND}`; ctx.fillText(f.subtitle, cx, y + dpi * 0.7); }
    if (f.author) { ctx.font = `700 ${dpi * 0.3}px ${FONT}`; ctx.fillText(f.author, cx, box.y + box.h * 0.8); }
  }
  function drawBelongs(ctx, W, H, box, dpi, f) {
    const cx = box.x + box.w / 2; ctx.fillStyle = "#111"; ctx.strokeStyle = "#111"; ctx.textAlign = "center"; ctx.lineWidth = Math.max(2, dpi / 60); ctx.lineCap = "round";
    ctx.font = `700 ${dpi * 0.5}px ${FONT}`; const t = f.belongsText || "This book belongs to"; const lines = wrapLines(ctx, t, box.w * 0.8);
    let y = box.y + box.h * 0.3; lines.forEach(l => { ctx.fillText(l, cx, y); y += dpi * 0.6; });
    y += dpi * 0.9; ctx.beginPath(); ctx.moveTo(box.x + box.w * 0.15, y); ctx.lineTo(box.x + box.w * 0.85, y); ctx.stroke();
    ctx.font = `400 ${dpi * 0.24}px ${HAND}`; ctx.fillText("name", cx, y + dpi * 0.34);
    for (let i = 0; i < 3; i++) { star(ctx, cx + (i - 1) * dpi * 0.8, y + dpi * 1.3, dpi * 0.22); ctx.stroke(); }
  }
  function swatchGrid(ctx, x, y, w, h, cols, rows, dpi, label) {
    const gx = dpi * 0.22, cw = (w - gx * (cols - 1)) / cols, ch = (h - gx * (rows - 1)) / rows;
    ctx.lineWidth = Math.max(2, dpi / 75); ctx.strokeStyle = "#111";
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { roundRect(ctx, x + c * (cw + gx), y + r * (ch + gx), cw, ch, dpi * 0.12); ctx.stroke(); }
  }
  function drawTest(ctx, W, H, box, dpi) {
    const cx = box.x + box.w / 2; ctx.fillStyle = "#111"; ctx.textAlign = "center";
    ctx.font = `700 ${dpi * 0.5}px ${FONT}`; ctx.fillText("Colour test page", cx, box.y + dpi * 0.7);
    ctx.font = `400 ${dpi * 0.26}px ${HAND}`; ctx.fillText("Try your pens and markers here first", cx, box.y + dpi * 1.1);
    swatchGrid(ctx, box.x + dpi * 0.2, box.y + dpi * 1.5, box.w - dpi * 0.4, box.h - dpi * 1.9, 3, 5, dpi);
  }
  function drawBackTest(ctx, W, H, box, dpi) {
    const cx = box.x + box.w / 2; ctx.fillStyle = "#111"; ctx.textAlign = "center";
    ctx.font = `400 ${dpi * 0.2}px ${HAND}`; ctx.fillText("test your colours here", cx, box.y + box.h - dpi * 1.15);
    swatchGrid(ctx, box.x + box.w * 0.1, box.y + box.h - dpi * 1.0, box.w * 0.8, dpi * 0.8, 6, 1, dpi);
  }
  function drawBackText(ctx, W, H, box, dpi, f) {
    ctx.fillStyle = "#111"; ctx.textAlign = "center"; ctx.font = `400 ${dpi * 0.3}px ${HAND}`;
    const lines = wrapLines(ctx, f.backText || "Thank you for colouring!", box.w * 0.8); let y = box.y + box.h / 2 - (lines.length - 1) * dpi * 0.2;
    lines.forEach(l => { ctx.fillText(l, box.x + box.w / 2, y); y += dpi * 0.4; });
  }

  /* spec = { type, art?, sheet, margins, box (content), bleed } ; env = { settings, imageFor(id), dpi } */
  async function renderPage(spec, env) {
    const dpi = env.dpi, sh = spec.sheet;
    const W = Math.round(sh.w * dpi), H = Math.round(sh.h * dpi);
    const page = newCanvas(W, H), ctx = page.getContext("2d");
    const px = v => v * dpi;
    const box = { x: px(spec.box.x), y: px(spec.box.y), w: px(spec.box.w), h: px(spec.box.h) };
    const f = env.settings.front || {};
    const info = { type: spec.type };
    if (spec.type === "blank") return { canvas: null, info };
    if (spec.type === "title") drawTitle(ctx, W, H, box, dpi, f);
    else if (spec.type === "belongs") drawBelongs(ctx, W, H, box, dpi, f);
    else if (spec.type === "test") drawTest(ctx, W, H, box, dpi);
    else if (spec.type === "back-test") drawBackTest(ctx, W, H, box, dpi);
    else if (spec.type === "back-text") drawBackText(ctx, W, H, box, dpi, env.settings);
    else if (spec.type === "art") {
      const im = await env.imageFor(spec.art.id);
      const pl = spec.placement; info.placement = pl;
      const sw = im.w * pl.scale * dpi, shh = im.h * pl.scale * dpi;
      const x0 = pl.x * dpi, y0 = pl.y * dpi, w1 = pl.w * dpi, h1 = pl.h * dpi;
      const bx = px(spec.imgBox.x), by = px(spec.imgBox.y), bx2 = bx + px(spec.imgBox.w), by2 = by + px(spec.imgBox.h);
      /* round inward so a half-covered edge pixel never leaks a dark (or light) border line */
      const cx0 = Math.max(0, Math.ceil(Math.max(x0 + 2, bx))), cy0 = Math.max(0, Math.ceil(Math.max(y0 + 2, by)));
      const cx1 = Math.min(W, Math.floor(Math.min(x0 + w1 - 2, bx2))), cy1 = Math.min(H, Math.floor(Math.min(y0 + h1 - 2, by2)));
      const tw = cx1 - cx0, th = cy1 - cy0;
      if (tw > 0 && th > 0) {
        const tmp = newCanvas(tw, th), t = tmp.getContext("2d");
        t.imageSmoothingEnabled = true; t.imageSmoothingQuality = "high";
        t.translate(x0 + w1 / 2 - cx0, y0 + h1 / 2 - cy0); t.rotate(pl.rot * Math.PI / 180);
        t.drawImage(im.img, -sw / 2, -shh / 2, sw, shh);
        const id = t.getImageData(0, 0, tw, th);
        const grey = C().luma(id.data, tw * th);
        const res = C().process(grey, tw, th, env.cleanup(spec.art), dpi / 300);
        const g = res.g, d = id.data;
        for (let i = 0, j = 0; i < g.length; i++, j += 4) { d[j] = d[j + 1] = d[j + 2] = g[i]; d[j + 3] = 255; }
        ctx.putImageData(id, cx0, cy0);
        Object.assign(info, res.info);
      }
      const cap = (spec.art.caption || "").trim();
      const cs = env.settings.caption || {};
      if (cap && cs.pos && cs.pos !== "none") {
        ctx.fillStyle = "#111"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        const size = fitText(ctx, cap, box.w * 0.9, (cs.size || 20) * dpi / 72, cs.font === "hand" ? HAND : FONT, cs.font === "hand" ? 400 : 700);
        void size;
        const capH = (cs.size || 20) * 1.7 / 72 * dpi;
        const cy = cs.pos === "top" ? box.y + capH / 2 : box.y + box.h - capH / 2;
        ctx.fillText(cap, box.x + box.w / 2, cy);
      }
    }
    return { canvas: page, info };
  }

  CBB.ColouringRender = { renderPage, loadFonts, ensureFonts };
})();
