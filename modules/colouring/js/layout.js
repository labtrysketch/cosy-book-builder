/* Colouring-book page plan and image placement (no DOM). Inches throughout. */
(function (root) {
  "use strict";

  /* settings.front: { title, belongs, test }  settings.sided: "single" | "double"
     settings.back: "blank" | "test" | "text"   n = number of art images */
  function plan(settings, n) {
    const pages = [], notes = [];
    const f = settings.front || {};
    if (f.title) pages.push({ type: "title" });
    if (f.belongs) pages.push({ type: "belongs" });
    if (f.test) pages.push({ type: "test" });
    const single = settings.sided !== "double";
    if (single && n && pages.length % 2 === 1) { pages.push({ type: "blank", why: "so the first picture lands on a right-hand page" }); }
    for (let i = 0; i < n; i++) {
      pages.push({ type: "art", art: i });
      if (single) pages.push({ type: settings.back === "test" ? "back-test" : settings.back === "text" ? "back-text" : "blank", back: true, art: i });
    }
    if (settings.pad !== false) {
      const min = settings.minPages || 24;
      if (n && pages.length < min) { const add = min - pages.length; for (let i = 0; i < add; i++) pages.push({ type: "blank", pad: true }); notes.push("Added " + add + " blank page" + (add > 1 ? "s" : "") + " to reach KDP's " + min + "-page minimum."); }
    }
    if (pages.length % 2 === 1) { pages.push({ type: "blank", pad: true }); notes.push("Added a blank last page to make an even page count."); }
    pages.forEach((p, i) => { p.index = i; p.side = i % 2 === 0 ? "right" : "left"; });
    return { pages, notes };
  }

  /* Place an image of size src (px) into box (in). rot = extra rotation 0/90/180/270; auto rotates 90 when that gives a bigger picture. */
  function placement(src, box, mode, rot, auto) {
    let r = ((rot || 0) % 360 + 360) % 360;
    const fit = (w, h) => (mode === "fill" ? Math.max(box.w / w, box.h / h) : Math.min(box.w / w, box.h / h));
    let autoRot = false;
    if (auto) {
      const here = r % 180 === 0 ? [src.w, src.h] : [src.h, src.w];
      const turned = [here[1], here[0]];
      if (mode === "fill" ? false : fit(turned[0], turned[1]) > fit(here[0], here[1]) * 1.15) { r = (r + 90) % 360; autoRot = true; }
    }
    const ew = r % 180 === 0 ? src.w : src.h, eh = r % 180 === 0 ? src.h : src.w;
    const s = fit(ew, eh); // inches per source pixel
    const w = ew * s, h = eh * s;
    return { rot: r, autoRot, scale: s, w, h, x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, dpi: 1 / s, box };
  }

  const api = { plan, placement };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else { root.CBB = root.CBB || {}; root.CBB.ColouringLayout = api; }
})(typeof window !== "undefined" ? window : globalThis);
