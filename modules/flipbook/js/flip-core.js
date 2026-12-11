/* Sudoku Book Maker — flip-book module (no browser APIs, so it is testable).
   Takes RGBA frames, trims, resizes to print size at 300 DPI and turns them into
   clean black-and-white art for a KDP black & white interior. */
(function (root) {
  'use strict';
  // Which source frame goes on each right-hand page.
  // mode 'fit'  = spread the animation evenly over all the pages (default)
  // mode 'nth'  = use every Nth frame, looping when it runs out
  function sampleIndices(frameCount, pages, mode, nth) {
    const out = [];
    if (!frameCount || !pages) return out;
    if (mode === 'nth') { const seq = []; const n = Math.max(1, nth | 0); for (let i = 0; i < frameCount; i += n) seq.push(i); for (let k = 0; k < pages; k++) out.push(seq[k % seq.length]); return out; }
    if (frameCount >= pages) { for (let k = 0; k < pages; k++) out.push(Math.min(frameCount - 1, Math.floor(k * frameCount / pages))); return out; }
    for (let k = 0; k < pages; k++) out.push(k % frameCount);
    return out;
  }
  // Composite on white and return luminance 0..255
  function toGray(f) {
    const n = f.w * f.h, g = new Float32Array(n), d = f.data;
    for (let i = 0; i < n; i++) { const a = d[i * 4 + 3] / 255; const l = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]; g[i] = l * a + 255 * (1 - a); }
    return g;
  }
  // Bounding box of non-white content across all frames (so the motion stays steady)
  function contentBox(frames) {
    let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
    for (const f of frames) { const g = toGray(f); for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) if (g[y * f.w + x] < 235) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
    if (x1 < 0) return null;
    const w = frames[0].w, h = frames[0].h; const side = Math.ceil(Math.max(x1 - x0, y1 - y0) * 1.08) + 4; const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    let sx = Math.round(cx - side / 2), sy = Math.round(cy - side / 2);
    return { x: sx, y: sy, s: Math.min(side, Math.max(w, h) * 2) };
  }
  // Crop a square (outside the frame counts as white) and resize to px×px with area-averaging / bilinear
  function cropResizeGray(f, box, px) {
    const g = toGray(f); const out = new Float32Array(px * px); const scale = box.s / px;
    const at = (x, y) => (x < 0 || y < 0 || x >= f.w || y >= f.h) ? 255 : g[y * f.w + x];
    for (let oy = 0; oy < px; oy++) for (let ox = 0; ox < px; ox++) {
      if (scale > 1) { // area average
        const sx0 = box.x + ox * scale, sy0 = box.y + oy * scale; let s = 0, c = 0;
        for (let y = Math.floor(sy0); y < Math.ceil(sy0 + scale); y++) for (let x = Math.floor(sx0); x < Math.ceil(sx0 + scale); x++) { s += at(x, y); c++; }
        out[oy * px + ox] = s / c;
      } else { // bilinear upscale
        const fx = box.x + (ox + 0.5) * scale - 0.5, fy = box.y + (oy + 0.5) * scale - 0.5; const x = Math.floor(fx), y = Math.floor(fy), ax = fx - x, ay = fy - y;
        out[oy * px + ox] = (at(x, y) * (1 - ax) + at(x + 1, y) * ax) * (1 - ay) + (at(x, y + 1) * (1 - ax) + at(x + 1, y + 1) * ax) * ay;
      }
    }
    return out;
  }
  function blur3(g, px) { const o = new Float32Array(g.length); for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) { let s = 0, c = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < px && Y < px) { s += g[Y * px + X]; c++; } } o[y * px + x] = s / c; } return o; }
  function edges(g, px) { // Sobel magnitude 0..~1
    const e = new Float32Array(g.length); const at = (x, y) => g[Math.min(px - 1, Math.max(0, y)) * px + Math.min(px - 1, Math.max(0, x))];
    for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) { const gx = at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1); const gy = at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1); e[y * px + x] = Math.sqrt(gx * gx + gy * gy) / (4 * 255); }
    return e;
  }
  function dilate(mask, px, r) { if (r <= 0) return mask; const o = new Uint8Array(mask.length); for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) if (mask[y * px + x]) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r + r) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < px && Y < px) o[Y * px + X] = 1; } return o; }
  // Styles (all pure black/white/grey on a clean white background):
  //  'outline' = bold black outlines + one light grey fill (default: cosy, never muddy)
  //  'lineart' = black outlines only, white fills (colouring-book look, crispest)
  //  'contrast'= high-contrast greyscale, background forced to pure white
  function toBW(gray, px, style) {
    const out = new Uint8Array(px * px); const sm = blur3(gray, px); const e = edges(sm, px); const lw = Math.max(1, Math.round(px / 160));
    if (style === 'contrast') { for (let i = 0; i < out.length; i++) { let t = (gray[i] - 40) / (215 - 40); t = Math.max(0, Math.min(1, t)); t = t * t * (3 - 2 * t); out[i] = t > 0.93 ? 255 : Math.round(t * 255); } return out; }
    let line = new Uint8Array(px * px); for (let i = 0; i < line.length; i++) line[i] = (e[i] > 0.22 || gray[i] < 70) ? 1 : 0; line = dilate(line, px, lw - 1);
    for (let i = 0; i < out.length; i++) { if (line[i]) out[i] = 0; else if (style === 'lineart') out[i] = 255; else out[i] = sm[i] < 225 ? (sm[i] < 70 ? 0 : 200) : 255; }
    return out;
  }
  // Full pipeline: frames (RGBA {w,h,data}) -> [{px, gray:Uint8Array}] and a resolution report
  function processFrames(frames, opts) {
    const sizeIn = opts.sizeIn || 1, px = Math.round(sizeIn * 300);
    const box = opts.trim === false ? { x: 0, y: 0, s: Math.max(frames[0].w, frames[0].h) } : (contentBox(frames) || { x: 0, y: 0, s: Math.max(frames[0].w, frames[0].h) });
    const srcDpi = Math.round(box.s / sizeIn);
    const out = frames.map(f => ({ px, gray: toBW(cropResizeGray(f, box, px), px, opts.style || 'outline') }));
    return { frames: out, px, srcDpi, lowRes: srcDpi < 300, box };
  }
  // Saved B&W frames (grayscale, already converted) -> same pipeline, without converting twice.
  // The content box is measured on the grayscale, exactly as contentBox() does on RGBA.
  function grayBox(frames) {
    let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
    for (const f of frames) { const g = f.gray; for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) if (g[y * f.w + x] < 235) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
    if (x1 < 0) return null;
    const w = frames[0].w, h = frames[0].h; const side = Math.ceil(Math.max(x1 - x0, y1 - y0) * 1.08) + 4; const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    return { x: Math.round(cx - side / 2), y: Math.round(cy - side / 2), s: Math.min(side, Math.max(w, h) * 2) };
  }
  function cropResizeFromGray(f, box, px) {
    const g = f.gray; const out = new Float32Array(px * px); const scale = box.s / px;
    const at = (x, y) => (x < 0 || y < 0 || x >= f.w || y >= f.h) ? 255 : g[y * f.w + x];
    for (let oy = 0; oy < px; oy++) for (let ox = 0; ox < px; ox++) {
      if (scale > 1) { const sx0 = box.x + ox * scale, sy0 = box.y + oy * scale; let s = 0, c = 0;
        for (let y = Math.floor(sy0); y < Math.ceil(sy0 + scale); y++) for (let x = Math.floor(sx0); x < Math.ceil(sx0 + scale); x++) { s += at(x, y); c++; }
        out[oy * px + ox] = s / c;
      } else { const fx = box.x + (ox + 0.5) * scale - 0.5, fy = box.y + (oy + 0.5) * scale - 0.5; const x = Math.floor(fx), y = Math.floor(fy), ax = fx - x, ay = fy - y;
        out[oy * px + ox] = (at(x, y) * (1 - ax) + at(x + 1, y) * ax) * (1 - ay) + (at(x, y + 1) * (1 - ax) + at(x + 1, y + 1) * ax) * ay; }
    }
    return out;
  }
  function processGrayFrames(frames, opts) {
    const sizeIn = opts.sizeIn || 1, px = Math.round(sizeIn * 300);
    const box = opts.trim === false ? { x: 0, y: 0, s: Math.max(frames[0].w, frames[0].h) } : (grayBox(frames) || { x: 0, y: 0, s: Math.max(frames[0].w, frames[0].h) });
    const srcDpi = Math.round(box.s / sizeIn);
    return { frames: frames.map(f => ({ px, gray: toBW(cropResizeFromGray(f, box, px), px, opts.style || 'outline') })), px, srcDpi, lowRes: srcDpi < 300, box };
  }
  // Grayscale master of a source frame, cropped to the animation's own content (keeps saved books small)
  function masterGray(f) { const g = toGray(f); const out = new Uint8Array(g.length); for (let i = 0; i < g.length; i++) out[i] = Math.round(g[i]); return { w: f.w, h: f.h, gray: out }; }
  const api = { sampleIndices, processFrames, processGrayFrames, masterGray, toBW, toGray };
  root.SBMFlip = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
