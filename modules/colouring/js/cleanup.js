/* Line-art clean-up on 8-bit greyscale buffers (no DOM). 0 = black ink, 255 = white paper. */
(function (root) {
  "use strict";

  function luma(rgba, n) {
    const g = new Uint8Array(n);
    for (let i = 0, j = 0; i < n; i++, j += 4) {
      const a = rgba[j + 3] / 255;
      const l = 0.299 * rgba[j] + 0.587 * rgba[j + 1] + 0.114 * rgba[j + 2];
      g[i] = Math.round(l * a + 255 * (1 - a)); // composite on white
    }
    return g;
  }
  function mean(g) { let s = 0; for (let i = 0; i < g.length; i += 7) s += g[i]; return s / Math.ceil(g.length / 7); }
  function ink(g, cut) { cut = cut || 128; let c = 0; for (let i = 0; i < g.length; i++) if (g[i] < cut) c++; return c / g.length; }
  function invert(g) { for (let i = 0; i < g.length; i++) g[i] = 255 - g[i]; return g; }

  function otsu(g) {
    const hist = new Float64Array(256); for (let i = 0; i < g.length; i += 3) hist[g[i]]++;
    let total = 0, sum = 0; for (let i = 0; i < 256; i++) { total += hist[i]; sum += i * hist[i]; }
    let wB = 0, sB = 0, best = 0;
    const score = new Float64Array(256);
    for (let t = 0; t < 256; t++) {
      wB += hist[t]; const wF = total - wB;
      sB += t * hist[t];
      if (!wB || !wF) continue;
      const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) * (mB - mF);
      score[t] = v; if (v > best) best = v;
    }
    /* the best threshold is a plateau between two clusters: take its middle */
    let lo = -1, hi = -1;
    for (let t = 0; t < 256; t++) if (score[t] >= best * 0.995) { if (lo < 0) lo = t; hi = t; }
    return lo < 0 ? 128 : Math.round((lo + hi) / 2);
  }

  /* running-sum box blur, radius r, edge clamped; separable */
  function boxBlur(src, w, h, r) {
    if (r < 1) return src.slice();
    const tmp = new Float32Array(w * h), out = new Uint8Array(w * h), d = 2 * r + 1;
    for (let y = 0; y < h; y++) {
      const o = y * w; let s = 0;
      for (let k = -r; k <= r; k++) s += src[o + Math.min(w - 1, Math.max(0, k))];
      for (let x = 0; x < w; x++) {
        tmp[o + x] = s / d;
        s += src[o + Math.min(w - 1, x + r + 1)] - src[o + Math.max(0, x - r)];
      }
    }
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let k = -r; k <= r; k++) s += tmp[Math.min(h - 1, Math.max(0, k)) * w + x];
      for (let y = 0; y < h; y++) {
        out[y * w + x] = Math.round(s / d);
        s += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
      }
    }
    return out;
  }
  function maxFilter(src, w, h, r) {
    const tmp = new Uint8Array(w * h), out = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let m = 0; for (let k = -r; k <= r; k++) { const v = src[y * w + Math.min(w - 1, Math.max(0, x + k))]; if (v > m) m = v; } tmp[y * w + x] = m; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let m = 0; for (let k = -r; k <= r; k++) { const v = tmp[Math.min(h - 1, Math.max(0, y + k)) * w + x]; if (v > m) m = v; } out[y * w + x] = m; }
    return out;
  }

  /* Divide out uneven paper tone / texture: estimate the paper brightness on a shrunken copy, then normalise. */
  function flattenBackground(g, w, h) {
    const f = Math.max(2, Math.round(Math.min(w, h) / 220));
    const sw = Math.max(1, Math.ceil(w / f)), sh = Math.max(1, Math.ceil(h / f));
    const small = new Uint8Array(sw * sh);
    for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
      let s = 0, n = 0;
      for (let yy = y * f; yy < Math.min(h, (y + 1) * f); yy++) for (let xx = x * f; xx < Math.min(w, (x + 1) * f); xx++) { s += g[yy * w + xx]; n++; }
      small[y * sw + x] = Math.round(s / n);
    }
    const bg = boxBlur(maxFilter(small, sw, sh, 3), sw, sh, 2);
    const out = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      const fy = Math.min(sh - 1, Math.max(0, (y + 0.5) / f - 0.5)), y0 = Math.floor(fy), y1 = Math.min(sh - 1, y0 + 1), ty = fy - y0;
      for (let x = 0; x < w; x++) {
        const fx = Math.min(sw - 1, Math.max(0, (x + 0.5) / f - 0.5)), x0 = Math.floor(fx), x1 = Math.min(sw - 1, x0 + 1), tx = fx - x0;
        const b = (bg[y0 * sw + x0] * (1 - tx) + bg[y0 * sw + x1] * tx) * (1 - ty) + (bg[y1 * sw + x0] * (1 - tx) + bg[y1 * sw + x1] * tx) * ty;
        const v = g[y * w + x] / Math.max(60, b) * 255;
        out[y * w + x] = v > 255 ? 255 : v < 0 ? 0 : v;
      }
    }
    return out;
  }

  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / Math.max(1e-6, b - a))); return t * t * (3 - 2 * t); };

  /* crisp: soft threshold at T. greys: levels with black/white points and gamma. */
  function levels(g, s) {
    const lut = new Uint8Array(256);
    for (let v = 0; v < 256; v++) {
      let o;
      if (s.mode === "greys") {
        const t = Math.min(1, Math.max(0, (v - s.black) / Math.max(1, s.white - s.black)));
        o = Math.pow(t, s.gamma || 1) * 255;
      } else o = smooth(s.T - s.soft, s.T + s.soft, v) * 255;
      if (s.clear && v >= s.clear) o = 255;
      lut[v] = Math.round(o);
    }
    for (let i = 0; i < g.length; i++) g[i] = lut[g[i]];
    return g;
  }

  /* Remove dark specks: connected groups of ink pixels smaller than minArea pixels turn white. Returns how many were removed. */
  function despeckle(g, w, h, minArea, cutoff) {
    if (minArea < 2) return 0;
    cutoff = cutoff || 170;
    const n = w * h, seen = new Uint8Array(n), q = new Int32Array(n);
    let tail = 0, removed = 0;
    for (let s = 0; s < n; s++) {
      if (seen[s] || g[s] >= cutoff) continue;
      const start = tail; q[tail++] = s; seen[s] = 1; let head = start;
      while (head < tail) {
        const p = q[head++], x = p % w, y = (p - x) / w;
        for (let dy = -1; dy <= 1; dy++) {
          const yy = y + dy; if (yy < 0 || yy >= h) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const xx = x + dx; if (xx < 0 || xx >= w) continue;
            const pp = yy * w + xx;
            if (!seen[pp] && g[pp] < cutoff) { seen[pp] = 1; q[tail++] = pp; }
          }
        }
      }
      if (tail - start < minArea) {
        removed++;
        for (let k = start; k < tail; k++) {
          const p = q[k], x = p % w, y = (p - x) / w; g[p] = 255;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
            const pp = yy * w + xx; if (!seen[pp] && g[pp] < 250) g[pp] = 255; // anti-alias halo
          }
        }
      }
    }
    return removed;
  }

  /* Grey-level morphology: one pass with a 3x3 square or cross. dark=true thickens ink (min filter). */
  function morphStep(g, w, h, dark, cross) {
    const out = new Uint8Array(w * h), pick = dark ? Math.min : Math.max;
    for (let y = 0; y < h; y++) {
      const y0 = y > 0 ? y - 1 : y, y1 = y < h - 1 ? y + 1 : y;
      for (let x = 0; x < w; x++) {
        const x0 = x > 0 ? x - 1 : x, x1 = x < w - 1 ? x + 1 : x;
        let m = g[y * w + x];
        m = pick(m, g[y0 * w + x], g[y1 * w + x], g[y * w + x0], g[y * w + x1]);
        if (!cross) m = pick(m, g[y0 * w + x0], g[y0 * w + x1], g[y1 * w + x0], g[y1 * w + x1]);
        out[y * w + x] = m;
      }
    }
    return out;
  }
  function thicken(g, w, h, r) {
    if (!r) return g;
    const dark = r > 0, n = Math.abs(r);
    let cur = g;
    for (let i = 0; i < n; i++) cur = morphStep(cur, w, h, dark, i % 2 === 1);
    return cur;
  }

  const DEFAULTS = { mode: "crisp", T: 0, soft: 22, black: 40, white: 225, gamma: 1, clear: 0, flatten: true, despeckle: 6, thick: 0, invert: "auto" };

  /* Full pipeline. g is a Uint8Array (modified in place or replaced). scale = dpi / 300 (sizes below are in 300-dpi pixels). */
  function process(g, w, h, opt, scale) {
    const s = Object.assign({}, DEFAULTS, opt || {}); scale = scale || 1;
    const info = { inverted: false, threshold: s.T, removed: 0 };
    if (s.invert === "on" || (s.invert === "auto" && mean(g) < 110)) { invert(g); info.inverted = true; }
    if (s.flatten) g = flattenBackground(g, w, h);
    let T = s.T;
    if (s.mode === "crisp" && !T) T = Math.min(215, Math.max(70, otsu(g)));
    info.threshold = T;
    g = levels(g, Object.assign({}, s, { T, soft: Math.max(1, s.soft) }));
    const side = (s.despeckle || 0) * scale;
    if (side >= 1.5) info.removed = despeckle(g, w, h, Math.round(side * side * 0.8));
    let r = Math.round((s.thick || 0) * scale);
    if (!r && s.thick && scale < 1) r = s.thick > 0 ? 1 : -1; // keep small previews honest
    g = thicken(g, w, h, r);
    info.ink = ink(g);
    return { g, info };
  }

  const api = { luma, mean, ink, invert, otsu, boxBlur, flattenBackground, levels, despeckle, thicken, process, DEFAULTS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else { root.CBB = root.CBB || {}; root.CBB.Cleanup = api; }
})(typeof window !== "undefined" ? window : globalThis);
