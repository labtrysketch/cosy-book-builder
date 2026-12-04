/* Artboards (SVG book): pure helpers, no DOM. Inches throughout. */
(function (root) {
  "use strict";
  const UNITS = { px: 1 / 96, in: 1, mm: 1 / 25.4, cm: 1 / 2.54, pt: 1 / 72, pc: 1 / 6 };

  const stem = (s) => String(s).replace(/\.[a-z0-9]+$/i, "");
  const naturalCompare = (a, b) => stem(a).localeCompare(stem(b), undefined, { numeric: true, sensitivity: "base" }) || String(a).localeCompare(String(b));

  /* ---- reading an SVG without rendering it ---- */
  function rootTag(text) { const m = /<svg\b[^>]*>/i.exec(text || ""); return m ? m[0] : ""; }
  function attr(tag, name) { const m = new RegExp("\\s" + name + "\\s*=\\s*(\"([^\"]*)\"|'([^']*)')", "i").exec(tag); return m ? (m[2] != null ? m[2] : m[3]) : null; }
  function lenIn(v) {
    if (v == null) return null; const m = /^\s*([0-9.]+(?:e[-+]?\d+)?)\s*([a-z%]*)\s*$/i.exec(v); if (!m || m[2] === "%") return null;
    const u = (m[2] || "px").toLowerCase(); return UNITS[u] ? parseFloat(m[1]) * UNITS[u] : null;
  }
  /* -> { vb:[x,y,w,h], w, h (natural inches), aspect, hasViewBox } or null when the size cannot be read from the tag */
  function measure(text) {
    const tag = rootTag(text); if (!tag) return null;
    const vbs = attr(tag, "viewBox"); let vb = null;
    if (vbs) { const n = vbs.trim().split(/[\s,]+/).map(Number); if (n.length === 4 && n.every(isFinite) && n[2] > 0 && n[3] > 0) vb = n; }
    const w = lenIn(attr(tag, "width")), h = lenIn(attr(tag, "height"));
    if (!vb && w && h) vb = [0, 0, w * 96, h * 96];
    if (!vb) return null;
    let nw = w, nh = h;
    if (!nw && !nh) { nw = vb[2] / 96; nh = vb[3] / 96; }
    else if (!nw) nw = nh * vb[2] / vb[3]; else if (!nh) nh = nw * vb[3] / vb[2];
    return { vb, w: nw, h: nh, aspect: vb[2] / vb[3], hasViewBox: !!vbs };
  }
  /* A copy of the SVG whose root has an exact viewBox + width/height (units: user units), for rendering only. */
  function forRender(text, vb, wUnits, hUnits) {
    const tag = rootTag(text); if (!tag) return text;
    let t = tag.replace(/\s(width|height|viewBox|preserveAspectRatio)\s*=\s*("[^"]*"|'[^']*')/gi, "");
    t = t.replace(/<svg\b/i, `<svg viewBox="${vb.join(" ")}" width="${wUnits}" height="${hUnits}" preserveAspectRatio="xMidYMid meet"`);
    return text.replace(tag, t);
  }
  const GOOD = /^(none|black|white|#000|#000000|#fff|#ffffff|#fefefe|rgb\(0,\s*0,\s*0\)|rgb\(255,\s*255,\s*255\)|currentcolor|transparent)$/i;
  /* quick line-art check from the text: colours, pictures, gradients, text */
  function analyze(text) {
    const t = String(text || ""), cols = new Set();
    for (const m of t.matchAll(/\b(?:fill|stroke|stop-color)\s*[=:]\s*["']?\s*([^"';>\s]+(?:\([^)]*\))?)/gi)) { const c = m[1].trim(); if (!GOOD.test(c)) cols.add(c.toLowerCase()); }
    const paths = (t.match(/<(path|circle|ellipse|rect|line|polyline|polygon)\b/gi) || []).length;
    return { colours: [...cols].slice(0, 8), hasColour: cols.size > 0, hasImage: /<image\b/i.test(t), hasGradient: /Gradient\b/i.test(t), hasText: /<text\b/i.test(t), hasFilter: /<filter\b|filter\s*=/i.test(t), shapes: paths, bytes: t.length };
  }
  const NEEDS_CLEAN = /<script\b|<foreignObject\b|\son[a-z]+\s*=/i;

  /* ---- page geometry ---- */
  const BLEED = 0.125;
  /* trim rectangle on the sheet for a page (KDP puts the bleed on the outer edge only) */
  function trimRect(trim, bleed, recto) { const x0 = bleed && !recto ? BLEED : 0, y0 = bleed ? BLEED : 0; return { x: x0, y: y0, w: trim.w, h: trim.h }; }
  /* the safe area (inside the margins and the gutter) and KDP's own minimum, both on the sheet */
  function boxes(trim, bleed, pageIndex, pageCount, userMargin, kdp) {
    const recto = pageIndex % 2 === 0, tr = trimRect(trim, bleed, recto), inside = kdp.insideMargin(pageCount), minOut = 0.25;
    const m = Math.max(minOut, Number(userMargin) || 0);
    const mk = (mm) => { const l = recto ? Math.max(inside, mm) : mm, r = recto ? mm : Math.max(inside, mm); return { x: tr.x + l, y: tr.y + mm, w: Math.max(0.1, tr.w - l - r), h: Math.max(0.1, tr.h - 2 * mm) }; };
    return { recto, trim: tr, safe: mk(m), kdp: mk(minOut), inside, sheet: kdp.sheetSize(trim, bleed) };
  }
  const normRot = (r) => ((Math.round((r || 0) / 90) * 90) % 360 + 360) % 360;
  /* Where an artwork goes. art = {w,h} natural inches, p = {fit, scale, dx, dy, rot}.
     fit: "fit" (inside the safe area), "fill" (covers the whole sheet, bleed included), "centre" (actual size).
     Returns the UNROTATED size w,h, the centre cx,cy and the rotation, all in inches on the sheet. */
  function place(art, p, bx) {
    const rot = normRot(p && p.rot), quarter = rot % 180 === 90;
    const nw = quarter ? art.h : art.w, nh = quarter ? art.w : art.h;
    const mode = (p && p.fit) || "fit";
    const target = mode === "fill" ? { x: 0, y: 0, w: bx.sheet.w, h: bx.sheet.h } : bx.safe;
    let s = mode === "fill" ? Math.max(target.w / nw, target.h / nh) : mode === "centre" ? 1 : Math.min(target.w / nw, target.h / nh);
    s *= (p && p.scale > 0 ? p.scale : 1);
    const ew = nw * s, eh = nh * s;
    const cx = target.x + target.w / 2 + ((p && p.dx) || 0), cy = target.y + target.h / 2 + ((p && p.dy) || 0);
    return { cx, cy, w: quarter ? eh : ew, h: quarter ? ew : eh, rot, ew, eh, mode };
  }

  /* SVG text turned by 0/90/180/270 about its own centre: content wrapped in a rotating <g>, viewBox swapped. */
  function rotated(text, vb, rot) {
    rot = normRot(rot); if (!rot) return { text, vb };
    const tag = rootTag(text), end = text.lastIndexOf("</svg>"); if (!tag || end < 0) return { text, vb };
    const cx = vb[0] + vb[2] / 2, cy = vb[1] + vb[3] / 2, q = rot % 180 === 90;
    const nvb = q ? [cx - vb[3] / 2, cy - vb[2] / 2, vb[3], vb[2]] : vb.slice();
    const i = text.indexOf(tag) + tag.length;
    return { text: text.slice(0, i) + `<g transform="rotate(${rot} ${cx} ${cy})">` + text.slice(i, end) + "</g>" + text.slice(end), vb: nvb };
  }

  /* ---- the real page list: front pages, artwork, blank backs, padding ---- */
  /* pages: [{id, kind:"svg"|"blank", back: null|true|false}]; book: {title, copyright, backs, pad, minPages}.
     -> [{type:"title"|"copyright"|"art"|"blank"|"back"|"pad", page?, index, recto}] */
  function sequence(pages, book) {
    const seq = [], push = (type, page) => seq.push({ type, page: page || null });
    if (book.title) push("title"); if (book.copyright) push("copyright");
    if (seq.length % 2 === 1 && pages.length && book.backs !== false) push("pad");
    for (const p of pages) {
      push(p.kind === "blank" ? "blank" : "art", p);
      const back = p.back == null ? book.backs !== false : !!p.back;
      if (back && p.kind !== "blank") push("back", p);
    }
    const min = book.pad !== false ? (book.minPages || 24) : 0;
    while (pages.length && seq.length < min) push("pad");
    if (seq.length % 2 === 1) push("pad");
    seq.forEach((s, i) => { s.index = i; s.recto = i % 2 === 0; });
    return seq;
  }
  /* pairs for a facing-pages view: page 1 sits alone on the right */
  function spreads(n) { const out = [[null, 0]]; for (let i = 1; i < n; i += 2) out.push([i, i + 1 < n ? i + 1 : null]); return n ? out : []; }

  const slug = (s, d) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || d || "book";

  const api = { naturalCompare, rotated, measure, forRender, analyze, NEEDS_CLEAN, boxes, place, sequence, spreads, trimRect, normRot, slug, BLEED, rootTag };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else { root.CBB = root.CBB || {}; root.CBB.SvgPagesCore = api; }
})(typeof window !== "undefined" ? window : globalThis);
