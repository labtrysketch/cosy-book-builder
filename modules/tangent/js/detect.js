/* Tangent library: trim/bleed detection, file-name tidy-up and page mapping. Pure functions, inches. */
(function (root) {
  "use strict";
  const BLEED = 0.125, TOL = 0.025;
  const TRIMS = [[5, 8], [5.06, 7.81], [5.25, 8], [5.5, 8.5], [6, 9], [6.14, 9.21], [6.69, 9.61], [7, 10], [7.44, 9.69], [7.5, 9.25], [8, 10], [8.25, 6], [8.25, 8.25], [8.25, 11], [8.27, 11.69], [8.5, 8.5], [8.5, 11]];
  const near = (a, b, t) => Math.abs(a - b) <= (t || TOL);
  const idOf = (w, h) => w + "x" + h;
  const label = (w, h) => w + " × " + h + " in";

  /* Given a page size in inches, find the KDP trim it is (with or without bleed). */
  function detect(w, h) {
    for (const [tw, th] of TRIMS) if (near(w, tw) && near(h, th)) return { trim: { w: tw, h: th, id: idOf(tw, th), label: label(tw, th) }, bleed: false, kind: "trim" };
    for (const [tw, th] of TRIMS) if (near(w, tw + BLEED) && near(h, th + BLEED * 2)) return { trim: { w: tw, h: th, id: idOf(tw, th), label: label(tw, th) }, bleed: true, kind: "bleed" };
    /* landscape or rotated pages */
    for (const [tw, th] of TRIMS) if (near(w, th) && near(h, tw) && tw !== th) return { trim: { w: th, h: tw, id: idOf(th, tw), label: label(th, tw) }, bleed: false, kind: "rotated" };
    return { trim: null, bleed: null, kind: "custom" };
  }

  /* Tidy a file name into a template name, and pick up hints (pages, trim, bleed). */
  function cleanName(file) {
    let n = String(file || "").replace(/\.[a-z0-9]{2,4}$/i, "");
    const hints = {};
    const m = n.match(/(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)/i); if (m) hints.trim = m[1] + "x" + m[2];
    const pg = n.match(/(\d{2,3})\s*(?:p\b|pg\b|pgs\b|pages?\b)/i) || n.match(/[\s_\-.](50|100|150|200)(?=[\s_\-.]|$)/);
    if (pg) hints.pages = Number(pg[1]);
    if (/no[\s_\-]*bleed|without[\s_\-]*bleed/i.test(n)) hints.bleed = false; else if (/bleed/i.test(n)) hints.bleed = true;
    n = n.replace(/(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)(\s*(?:in|inch|inches)\b)?/gi, " ")
      .replace(/(\d{1,3})\s*(?:p\b|pg\b|pgs\b|pages?\b)/gi, " ").replace(/no[\s_\-]*bleed|without[\s_\-]*bleed|with[\s_\-]*bleed|bleed/gi, " ")
      .replace(/\(\d+\)/g, " ").replace(/[_\-.]+/g, " ").replace(/\b(50|100|150|200)\b/g, " ").replace(/\b(interior|kdp|tangent|templates?|pdf)\b/gi, " ").replace(/\s+/g, " ").trim();
    if (!n) n = String(file || "Template").replace(/\.[a-z0-9]{2,4}$/i, "");
    n = n.replace(/\b\w/g, c => c.toUpperCase());
    return { name: n, hints };
  }

  /* How a source page maps onto the book's page.
     src: { w, h, trim, bleed }  dest: { trim:{w,h}, bleed:boolean }  recto flags: page is a right-hand page.
     Returns { mode: "direct"|"bleed"|"scale", sheet:{w,h}, dx, dy, scale } with dx/dy in inches and scale as a multiplier of the source. */
  function mapping(src, dest, srcRecto, destRecto) {
    const sheet = { w: dest.trim.w + (dest.bleed ? BLEED : 0), h: dest.trim.h + (dest.bleed ? BLEED * 2 : 0) };
    const sameTrim = src.trim && near(src.trim.w, dest.trim.w) && near(src.trim.h, dest.trim.h) && src.bleed !== null;
    if (sameTrim) {
      const sx = src.bleed && !srcRecto ? BLEED : 0, sy = src.bleed ? BLEED : 0;
      const tx = dest.bleed && !destRecto ? BLEED : 0, ty = dest.bleed ? BLEED : 0;
      const direct = !!src.bleed === !!dest.bleed && srcRecto === destRecto;
      return { mode: direct ? "direct" : "bleed", sheet, dx: tx - sx, dy: ty - sy, scale: 1 };
    }
    if (near(src.w, sheet.w) && near(src.h, sheet.h)) return { mode: "direct", sheet, dx: 0, dy: 0, scale: 1 };
    const s = Math.min(sheet.w / src.w, sheet.h / src.h);
    return { mode: "scale", sheet, dx: (sheet.w - src.w * s) / 2, dy: (sheet.h - src.h * s) / 2, scale: s };
  }

  function describeMismatch(src, dest) {
    if (!src.trim) return { level: "bad", text: "Page size " + label(src.w, src.h) + " isn’t a standard KDP trim. It will be scaled to fit your book." };
    const same = near(src.trim.w, dest.trim.w) && near(src.trim.h, dest.trim.h);
    if (!same) return { level: "bad", text: "This template is " + src.trim.label + " but your book is " + dest.trim.w + " × " + dest.trim.h + " in. Its pages won’t line up unless you switch your book’s trim or let them scale." };
    if (!!src.bleed !== !!dest.bleed) return { level: "warn", text: src.bleed ? "This template includes bleed but your book doesn’t. The extra edge will be trimmed off." : "This template has no bleed but your book does. White edge will be added." };
    return { level: "ok", text: "Matches your book’s trim" + (dest.bleed ? " and bleed." : ".") };
  }

  const api = { TRIMS, BLEED, detect, cleanName, mapping, describeMismatch, near };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else { root.CBB = root.CBB || {}; root.CBB.TangentDetect = api; }
})(typeof window !== "undefined" ? window : globalThis);
