/* Cosy Puzzle Creator — drawing layer.
   Every puzzle is drawn with a "painter": lines, rectangles, circles, text. The same drawing code
   feeds the on-screen preview (canvas) and the print PDF (jsPDF vector lines + real text), so
   what you see is what you print. All coordinates are in INCHES; line widths in points; text size in points. */
(function (root) {
  const NS = (root.CBBP = root.CBBP || {});

  NS.palettes = {
    cosy: { name: "Cosy colour", ink: "#1D2459", grid: "#1D2459", thin: "#6F86C4", light: "#E4F6F8", tint: "#EEF9FB", accent: "#1F5FC9",
            accent2: "#4FC3CF", soft: "#BFEAF0", solved: "#1F5FC9", paper: "#FFFFFF", muted: "#7A86B5", block: "#2B2F7A" },
    bw:   { name: "Black & white (cheapest to print)", ink: "#000000", grid: "#000000", thin: "#7A7A7A", light: "#EDEDED", tint: "#F4F4F4", accent: "#000000",
            accent2: "#555555", soft: "#D4D4D4", solved: "#3A3A3A", paper: "#FFFFFF", muted: "#666666", block: "#222222" }
  };

  /* font sets: head = titles, body = everything else. cap = cap-height ratio used to centre text vertically. */
  NS.fontSets = {
    fredoka: { label: "Cosy rounded (Fredoka)", head: { key: "fredoka", cap: 0.70 }, body: { key: "fredoka", cap: 0.70 } },
    nunito:  { label: "Soft & readable (Nunito)", head: { key: "nunito", cap: 0.705 }, body: { key: "nunito", cap: 0.705 } },
    patrick: { label: "Handwritten (Patrick Hand)", head: { key: "patrick", cap: 0.66 }, body: { key: "patrick", cap: 0.66 } },
    cosybun: { label: "Cosy Bun titles + Nunito", head: { key: "cosybun", cap: 0.70 }, body: { key: "nunito", cap: 0.705 } },
    classic: { label: "Classic (Helvetica)", head: { key: "helvetica", cap: 0.72 }, body: { key: "helvetica", cap: 0.72 } }
  };

  function ascii(s) {
    return String(s)
      .replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2013\u2014]/g, "-")
      .replace(/\u2026/g, "...").replace(/\u00d7/g, "x").replace(/[\u00b7\u2022]/g, "-")
      .replace(/[\u00e9\u00e8\u00ea]/g, "e").replace(/[\u00c9]/g, "E").replace(/[^\x20-\x7e]/g, "");
  }
  NS.ascii = ascii;

  /* ---- font loading (lazy; each font file is a small script that fills CBBP.fontData) ---- */
  const scriptBase = (function () {
    try { if (typeof document !== "undefined" && document.currentScript) return document.currentScript.src.replace(/js\/[^\/]*$/, ""); } catch (e) {}
    return "";
  })();
  NS.fontBase = scriptBase;
  NS.loadFontData = function (key) {
    if (key === "helvetica") return Promise.resolve(null);
    if (NS.fontData && NS.fontData[key]) return Promise.resolve(NS.fontData[key]);
    if (typeof document === "undefined") return Promise.reject(new Error("font not loaded: " + key));
    return new Promise((res, rej) => {
      const s = document.createElement("script");
      s.src = NS.fontBase + "fonts/" + key + ".js";
      s.onload = () => (NS.fontData && NS.fontData[key] ? res(NS.fontData[key]) : rej(new Error("font file empty: " + key)));
      s.onerror = () => rej(new Error("could not load font " + key));
      document.head.appendChild(s);
    });
  };
  NS.loadFontSet = async function (setId) {
    const fs = NS.fontSets[setId] || NS.fontSets.fredoka;
    await NS.loadFontData(fs.head.key); await NS.loadFontData(fs.body.key);
    return fs;
  };
  /* make the fonts usable in the browser canvas */
  NS.registerCanvasFonts = async function (setId) {
    const fs = await NS.loadFontSet(setId);
    if (typeof FontFace === "undefined") return fs;
    for (const role of ["head", "body"]) {
      const k = fs[role].key;
      if (k === "helvetica") continue;
      const d = NS.fontData[k];
      for (const w of ["regular", "bold"]) {
        const name = "CBB-" + k + "-" + w;
        if (NS._cf && NS._cf[name]) continue;
        const b64 = d[w] || d.regular;
        const face = new FontFace("CBB-" + k, `url(data:font/ttf;base64,${b64})`, { weight: w === "bold" ? "700" : "400" });
        await face.load(); document.fonts.add(face);
        (NS._cf = NS._cf || {})[name] = true;
      }
    }
    return fs;
  };
  function b64ToBin(b64) { return typeof atob !== "undefined" ? atob(b64) : Buffer.from(b64, "base64").toString("binary"); }
  NS.registerPdfFonts = async function (doc, setId) {
    const fs = await NS.loadFontSet(setId);
    const names = {};
    for (const role of ["head", "body"]) {
      const k = fs[role].key;
      if (k === "helvetica") { names[role] = "helvetica"; continue; }
      names[role] = "CBB-" + k;
      if (doc.__cbb && doc.__cbb[k]) continue;
      const d = NS.fontData[k];
      for (const w of ["regular", "bold"]) {
        const file = `${k}-${w}.ttf`;
        doc.addFileToVFS(file, d[w] || d.regular);
        doc.addFont(file, "CBB-" + k, w === "bold" ? "bold" : "normal");
      }
      (doc.__cbb = doc.__cbb || {})[k] = true;
    }
    return { fs, names };
  };

  /* ---- painters ---- */
  function base(kind, fs, names) {
    return { kind, fs, names, ascii };
  }

  NS.pdfPainter = function (doc, fs, names, ox = 0, oy = 0) {
    const P = base("pdf", fs, names); P.doc = doc;
    const fam = (role) => names[role] || "helvetica";
    const setF = (o) => {
      const role = o && o.font === "head" ? "head" : "body";
      doc.setFont(fam(role), o && o.bold ? "bold" : "normal");
      doc.setFontSize((o && o.size) || 10);
      return role;
    };
    const col = (c) => c || "#000000";
    P.ox = ox; P.oy = oy;
    P.setOrigin = (x, y) => { P.ox = x; P.oy = y; };
    P.text = (str, x, y, o = {}) => {
      const role = setF(o);
      doc.setTextColor(col(o.color));
      const size = o.size || 10;
      let yy = y + P.oy;
      if (o.base === "mid") yy += (fs[role].cap * size) / 72 / 2;
      else if (o.base === "top") yy += (fs[role].cap * size) / 72;
      doc.text(ascii(str), x + P.ox, yy, { align: o.align || "left", baseline: "alphabetic" });
    };
    P.measure = (str, size, o = {}) => { setF(Object.assign({}, o, { size })); return doc.getTextWidth(ascii(str)); };
    P.line = (x1, y1, x2, y2, o = {}) => {
      doc.setDrawColor(col(o.color)); doc.setLineWidth((o.lw || 0.5) / 72);
      doc.setLineCap(o.cap || "butt");
      if (o.dash) doc.setLineDashPattern(o.dash, 0);
      doc.line(x1 + P.ox, y1 + P.oy, x2 + P.ox, y2 + P.oy);
      if (o.dash) doc.setLineDashPattern([], 0);
    };
    P.rect = (x, y, w, h, o = {}) => {
      const style = o.fill && o.stroke ? "FD" : o.fill ? "F" : "S";
      if (o.fill) doc.setFillColor(col(o.fill));
      if (o.stroke || !o.fill) { doc.setDrawColor(col(o.stroke)); doc.setLineWidth((o.lw || 0.5) / 72); }
      if (o.dash) doc.setLineDashPattern(o.dash, 0);
      doc.setLineJoin(o.join || "miter");
      if (o.r) doc.roundedRect(x + P.ox, y + P.oy, w, h, o.r, o.r, style); else doc.rect(x + P.ox, y + P.oy, w, h, style);
      if (o.dash) doc.setLineDashPattern([], 0);
    };
    P.circle = (cx, cy, r, o = {}) => {
      const style = o.fill && o.stroke ? "FD" : o.fill ? "F" : "S";
      if (o.fill) doc.setFillColor(col(o.fill));
      if (o.stroke || !o.fill) { doc.setDrawColor(col(o.stroke)); doc.setLineWidth((o.lw || 0.5) / 72); }
      doc.circle(cx + P.ox, cy + P.oy, r, style);
    };
    P.poly = (pts, o = {}) => {
      if (pts.length < 2) return;
      const rel = [];
      for (let i = 1; i < pts.length; i++) rel.push([pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]]);
      const style = o.fill && o.stroke ? "FD" : o.fill ? "F" : "S";
      if (o.fill) doc.setFillColor(col(o.fill));
      if (o.stroke || !o.fill) { doc.setDrawColor(col(o.stroke)); doc.setLineWidth((o.lw || 0.5) / 72); }
      doc.setLineCap(o.cap || "butt"); doc.setLineJoin(o.join || "miter");
      doc.lines(rel, pts[0][0] + P.ox, pts[0][1] + P.oy, [1, 1], style, !!o.close);
    };
    return P;
  };

  NS.canvasPainter = function (ctx, scale, fs) {
    const P = base("canvas", fs, null); P.ctx = ctx;
    P.ox = 0; P.oy = 0;
    P.setOrigin = (x, y) => { P.ox = x; P.oy = y; };
    const fam = (o) => {
      const role = o && o.font === "head" ? "head" : "body";
      const k = fs[role].key;
      return { role, css: k === "helvetica" ? "Helvetica, Arial, sans-serif" : `"CBB-${k}", sans-serif` };
    };
    const px = (v) => v;       // ctx is pre-scaled to inches
    P.text = (str, x, y, o = {}) => {
      const f = fam(o), size = o.size || 10;
      ctx.font = `${o.bold ? "700" : "400"} ${size / 72}px ${f.css}`;
      ctx.fillStyle = o.color || "#000"; ctx.textAlign = o.align || "left"; ctx.textBaseline = "alphabetic";
      let yy = y + P.oy;
      if (o.base === "mid") yy += (fs[f.role].cap * size) / 72 / 2;
      else if (o.base === "top") yy += (fs[f.role].cap * size) / 72;
      ctx.fillText(ascii(str), x + P.ox, yy);
    };
    P.measure = (str, size, o = {}) => {
      const f = fam(o);
      ctx.font = `${o.bold ? "700" : "400"} ${size / 72}px ${f.css}`;
      return ctx.measureText(ascii(str)).width;
    };
    P.line = (x1, y1, x2, y2, o = {}) => {
      ctx.strokeStyle = o.color || "#000"; ctx.lineWidth = (o.lw || 0.5) / 72; ctx.lineCap = o.cap || "butt";
      ctx.setLineDash(o.dash || []);
      ctx.beginPath(); ctx.moveTo(x1 + P.ox, y1 + P.oy); ctx.lineTo(x2 + P.ox, y2 + P.oy); ctx.stroke(); ctx.setLineDash([]);
    };
    P.rect = (x, y, w, h, o = {}) => {
      ctx.beginPath();
      if (o.r) {
        const r = Math.min(o.r, w / 2, h / 2), X = x + P.ox, Y = y + P.oy;
        ctx.moveTo(X + r, Y); ctx.arcTo(X + w, Y, X + w, Y + h, r); ctx.arcTo(X + w, Y + h, X, Y + h, r);
        ctx.arcTo(X, Y + h, X, Y, r); ctx.arcTo(X, Y, X + w, Y, r); ctx.closePath();
      } else ctx.rect(x + P.ox, y + P.oy, w, h);
      if (o.fill) { ctx.fillStyle = o.fill; ctx.fill(); }
      if (o.stroke || !o.fill) { ctx.strokeStyle = o.stroke || "#000"; ctx.lineWidth = (o.lw || 0.5) / 72; ctx.lineJoin = o.join || "miter"; ctx.setLineDash(o.dash || []); ctx.stroke(); ctx.setLineDash([]); }
    };
    P.circle = (cx, cy, r, o = {}) => {
      ctx.beginPath(); ctx.arc(cx + P.ox, cy + P.oy, r, 0, Math.PI * 2);
      if (o.fill) { ctx.fillStyle = o.fill; ctx.fill(); }
      if (o.stroke || !o.fill) { ctx.strokeStyle = o.stroke || "#000"; ctx.lineWidth = (o.lw || 0.5) / 72; ctx.stroke(); }
    };
    P.poly = (pts, o = {}) => {
      if (pts.length < 2) return;
      ctx.beginPath(); ctx.moveTo(pts[0][0] + P.ox, pts[0][1] + P.oy);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0] + P.ox, pts[i][1] + P.oy);
      if (o.close) ctx.closePath();
      if (o.fill) { ctx.fillStyle = o.fill; ctx.fill(); }
      if (o.stroke || !o.fill) { ctx.strokeStyle = o.stroke || "#000"; ctx.lineWidth = (o.lw || 0.5) / 72; ctx.lineCap = o.cap || "butt"; ctx.lineJoin = o.join || "miter"; ctx.stroke(); }
    };
    return P;
  };

  /* A recording painter: remembers everything drawn (used by the self-tests to check solution pages). */
  NS.recordPainter = function (fs) {
    const P = base("record", fs, null);
    P.ops = []; P.ox = 0; P.oy = 0; P.setOrigin = () => {}; P.cur = null;
    P.tag = (t) => { P.cur = t; };
    P.text = (s, x, y, o) => P.ops.push({ t: "text", s: ascii(s), x, y, o: o || {}, tag: P.cur });
    P.measure = (s, size) => ascii(s).length * size * 0.5 / 72;
    for (const k of ["line", "rect", "circle", "poly"]) P[k] = (...a) => P.ops.push({ t: k, a });
    return P;
  };

  /* ---- little shared helpers ---- */
  NS.fitBox = function (box, aspect, align = "center") {   // aspect = w/h
    let w = box.w, h = box.w / aspect;
    if (h > box.h) { h = box.h; w = h * aspect; }
    const x = box.x + (box.w - w) / 2;
    const y = align === "top" ? box.y : box.y + (box.h - h) / 2;
    return { x, y, w, h };
  };
  NS.star = function (P, cx, cy, r, o = {}) {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r;
      pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    }
    P.poly(pts, Object.assign({ close: true, join: "round" }, o));
  };
  NS.heart = function (P, cx, cy, r, o = {}) {
    const pts = [];
    for (let i = 0; i <= 40; i++) {
      const t = (i / 40) * Math.PI * 2;
      const x = 16 * Math.pow(Math.sin(t), 3), y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      pts.push([cx + (x / 17) * r, cy + (y / 17) * r]);
    }
    P.poly(pts, Object.assign({ close: true, join: "round" }, o));
  };
  NS.arcPoints = function (cx, cy, r, a0, a1, steps) {
    const n = steps || Math.max(6, Math.ceil(Math.abs(a1 - a0) / (Math.PI / 24)));
    const pts = [];
    for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
    return pts;
  };
  NS.wrapText = function (P, text, maxW, size, o = {}) {
    const words = String(text).split(/\s+/), lines = [];
    let cur = "";
    for (const w of words) {
      const t = cur ? cur + " " + w : w;
      if (cur && P.measure(t, size, o) > maxW) { lines.push(cur); cur = w; } else cur = t;
    }
    if (cur) lines.push(cur);
    return lines;
  };
  NS.diffLabel = { easy: "Easy", medium: "Medium", hard: "Hard", expert: "Expert" };
  NS.diffStars = { easy: 1, medium: 2, hard: 3, expert: 4 };
})(typeof window !== "undefined" ? window : globalThis);
