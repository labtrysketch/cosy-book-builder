/* Page corners: pure logic (no DOM). Inches. */
(function (root) {
  "use strict";
  const DEFAULTS = () => ({
    numbers: { on: false, artOnly: true, centre: true, count: "book", size: 10 },
    flip: { on: false, frames: [], setName: "", applyTo: "art", overflow: "loop", start: 1, size: 0.8, edge: 0.5, fps: 10 }
  });
  function merge(d) {
    const base = DEFAULTS(); d = d || {};
    return { numbers: Object.assign(base.numbers, d.numbers || {}), flip: Object.assign(base.flip, d.flip || {}, { frames: (d.flip && Array.isArray(d.flip.frames)) ? d.flip.frames : [] }) };
  }
  const BODY = new Set(["art", "blank", "back", "pad"]);
  /* seq indices that count as "after the front matter" */
  function bodyIndices(seq) {
    const first = seq.findIndex(s => s.type === "art"); const out = [];
    seq.forEach((s, i) => { if (BODY.has(s.type) && (s.type !== "pad" || (first >= 0 && i > first))) out.push(i); });
    return out;
  }
  function eligible(seq, applyTo) { return applyTo === "all" ? bodyIndices(seq) : seq.map((s, i) => s.type === "art" ? i : -1).filter(i => i >= 0); }
  /* frame number (0-based) for the k-th eligible page, or -1 for none */
  function frameIndex(k, n, overflow, start) {
    if (!n) return -1; const kk = k + Math.max(0, (start | 0) - 1);
    if (overflow === "pingpong") { if (n === 1) return 0; const per = 2 * n - 2, j = kk % per; return j < n ? j : per - j; }
    if (overflow === "hold") return Math.min(kk, n - 1);
    if (overflow === "stop") return kk < n ? kk : -1;
    return kk % n;
  }
  /* what to print as the page number for seq index i (or null) */
  function numberFor(seq, i, opt) {
    const s = seq[i]; if (!s || !opt.on) return null;
    if (opt.artOnly ? s.type !== "art" : !BODY.has(s.type) || (s.type === "pad" && !(seq.findIndex(x => x.type === "art") >= 0 && i > seq.findIndex(x => x.type === "art")))) return null;
    if (opt.count === "art") return seq.slice(0, i + 1).filter(x => x.type === "art").length;
    return i + 1;
  }
  const KDP_MIN = 0.25;
  /* overlay items for seq index i. bx = boxes() result; frames = the saved frames */
  function items(seq, i, bx, st, kdpMin) {
    const out = [], tr = bx.trim, recto = bx.recto, min = kdpMin || KDP_MIN;
    const n = numberFor(seq, i, st.numbers);
    if (n != null) {
      const size = Math.max(6, Math.min(18, +st.numbers.size || 10)), base = tr.y + tr.h - (min + 0.07);
      if (st.numbers.centre) out.push({ type: "text", text: String(n), x: bx.safe.x + bx.safe.w / 2, y: base, size, font: "body", align: "center", color: "#333333" });
      else out.push({ type: "text", text: String(n), x: recto ? bx.safe.x + bx.safe.w : bx.safe.x, y: tr.y + min + 0.17, size, font: "body", align: recto ? "right" : "left", color: "#333333" });
    }
    const f = st.flip;
    if (f.on && f.frames.length) {
      const el = eligible(seq, f.applyTo), k = el.indexOf(i);
      if (k >= 0) {
        const fi = frameIndex(k, f.frames.length, f.overflow, f.start);
        if (fi >= 0) {
          const em = Math.max(min, +f.edge || 0.5), size = Math.max(0.2, Math.min(+f.size || 0.8, Math.min(tr.w, tr.h) / 3));
          out.push({ type: "svg", svg: f.frames[fi].svg, w: size, h: size, x: recto ? tr.x + tr.w - em - size : tr.x + em, y: tr.y + tr.h - em - size, anchor: recto ? "br" : "bl", frame: fi });
        }
      }
    }
    return out;
  }

  /* ---- built-in demo: a bouncing heart, 24 frames, line art ---- */
  function demoFrames(n) {
    n = n || 24; const out = [];
    for (let i = 0; i < n; i++) {
      const t = i / n, lift = Math.abs(Math.sin(Math.PI * t)) , up = 34 * lift;               // 0 on the ground, 34 up
      const ground = 1 - lift, sq = Math.pow(ground, 6) * 0.28, sy = 1 - sq, sx = 1 + sq * 0.9;  // squash when it lands
      const tilt = (Math.sin(2 * Math.PI * t)) * 6;
      const sh = 0.55 + 0.45 * ground, hw = 26 * sh;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="none" stroke="#000" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">` +
        `<ellipse cx="50" cy="92" rx="${hw.toFixed(2)}" ry="${(4 * sh).toFixed(2)}"/>` +
        `<g transform="translate(50 ${(88 - up).toFixed(2)}) rotate(${tilt.toFixed(2)}) scale(${sx.toFixed(3)} ${sy.toFixed(3)}) translate(-50 -85)">` +
        `<path fill="#fff" d="M50 85 C10 55 15 25 35 25 C45 25 50 33 50 38 C50 33 55 25 65 25 C85 25 90 55 50 85 Z"/></g></g></svg>`;
      out.push({ name: "heart-" + String(i + 1).padStart(2, "0") + ".svg", svg });
    }
    return out;
  }
  const api = { DEFAULTS, merge, bodyIndices, eligible, frameIndex, numberFor, items, demoFrames, KDP_MIN };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else { root.CBB = root.CBB || {}; root.CBB.CornersLogic = api; }
})(typeof window !== "undefined" ? window : globalThis);
