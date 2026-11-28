/* KDP cover geometry. Pure maths, no DOM. All lengths in inches unless a name ends in Mm / Px.
   Paperback: KDP "Create a Paperback Cover" help page.
   Hardcover (case laminate): KDP "Create a Hardcover Cover" help page + KDP's cover calculator values
   (wrap 15 mm, board = trim + 5 mm wide / + 6 mm tall, hinge 10 mm, spine = pages x paper + 4.8 mm). */
(function (root) {
  "use strict";
  var MM = 25.4;
  var BLEED = 0.125;                 // paperback bleed
  var SAFE = 0.125;                  // text margin inside trim / board edge
  var SPINE_TEXT_INSET = 0.0625;     // gap between spine text and spine fold
  var HC = {
    wrap: 15 / MM,                   // 0.591
    boardAddW: 5 / MM,               // 0.197
    boardAddH: 6 / MM,               // 0.236
    hinge: 10 / MM,                  // 0.394
    spineAdd: 4.8 / MM,              // 0.189
    barcodeAboveBoard: 0.375,
    barcodeFromHinge: 0.25
  };
  var BARCODE = { w: 2, h: 1.2, fromSpine: 0.25, fromBottom: 0.25 };
  var MIN_SPINE_TEXT_PAGES = 79;
  var DPI = 300;

  var PAPERS = [
    { id: "bw-white",   label: "Black & white, white paper", perPage: 0.002252, color: false, hardcover: true },
    { id: "bw-cream",   label: "Black & white, cream paper", perPage: 0.0025,   color: false, hardcover: true },
    { id: "std-color",  label: "Standard colour, white paper", perPage: 0.002252, color: true,  hardcover: false },
    { id: "prem-color", label: "Premium colour, white paper", perPage: 0.002347, color: true,  hardcover: true }
  ];
  /* KDP print page limits (paperback / hardcover). */
  var LIMITS = {
    paperback: { "bw-white": [24, 828], "bw-cream": [24, 776], "std-color": [72, 600], "prem-color": [24, 828] },
    hardcover: { "bw-white": [75, 550], "bw-cream": [75, 550], "prem-color": [75, 550] }
  };
  var TRIMS = [
    { id: "5x8",       w: 5,    h: 8 },
    { id: "5.06x7.81", w: 5.06, h: 7.81 },
    { id: "5.25x8",    w: 5.25, h: 8 },
    { id: "5.5x8.5",   w: 5.5,  h: 8.5 },
    { id: "6x9",       w: 6,    h: 9 },
    { id: "6.14x9.21", w: 6.14, h: 9.21 },
    { id: "6.69x9.61", w: 6.69, h: 9.61 },
    { id: "7x10",      w: 7,    h: 10 },
    { id: "7.44x9.69", w: 7.44, h: 9.69 },
    { id: "7.5x9.25",  w: 7.5,  h: 9.25 },
    { id: "8x10",      w: 8,    h: 10 },
    { id: "8.25x6",    w: 8.25, h: 6 },
    { id: "8.25x8.25", w: 8.25, h: 8.25 },
    { id: "8.5x8.5",   w: 8.5,  h: 8.5 },
    { id: "8.5x11",    w: 8.5,  h: 11 },
    { id: "8.27x11.69", w: 8.27, h: 11.69 }
  ];
  var HC_TRIMS = ["5.5x8.5", "6x9", "6.14x9.21", "7x10", "8.25x11"];
  TRIMS.push({ id: "8.25x11", w: 8.25, h: 11 });
  var CUSTOM_LIMITS = { minW: 4, maxW: 8.5, minH: 6, maxH: 11.69 };

  function r(n, d) { var p = Math.pow(10, d == null ? 4 : d); return Math.round(n * p) / p; }
  function paperById(id) { for (var i = 0; i < PAPERS.length; i++) if (PAPERS[i].id === id) return PAPERS[i]; return PAPERS[0]; }
  function trimById(id) { for (var i = 0; i < TRIMS.length; i++) if (TRIMS[i].id === id) return TRIMS[i]; return null; }
  function trimLabel(t, units) {
    if (units === "mm") return r(t.w * MM, 1) + " × " + r(t.h * MM, 1) + " mm";
    return r(t.w, 3) + " × " + r(t.h, 3) + " in";
  }
  function rect(x, y, w, h) { return { x: x, y: y, w: w, h: h }; }
  function mirror(rc, W) { return rc ? { x: W - rc.x - rc.w, y: rc.y, w: rc.w, h: rc.h } : rc; }
  function px(inches) { return Math.round(inches * DPI); }
  function pxRect(rc) { return rc ? { x: px(rc.x), y: px(rc.y), w: px(rc.w), h: px(rc.h) } : rc; }

  /* setup: { binding, paper, trimW, trimH, pages, rtl } (inches). Returns the full layout. */
  function compute(setup) {
    var binding = setup.binding === "hardcover" ? "hardcover" : "paperback";
    var paper = paperById(setup.paper);
    var tw = Number(setup.trimW) || 6, th = Number(setup.trimH) || 9;
    var pages = Math.max(1, Math.round(Number(setup.pages) || 1));
    var hc = binding === "hardcover";
    var perPage = paper.perPage;
    var spine = pages * perPage + (hc ? HC.spineAdd : 0);
    var out = { binding: binding, paper: paper, pages: pages, perPage: perPage, trimW: tw, trimH: th,
      rtl: !!setup.rtl, dpi: DPI, warnings: [], spineTextAllowed: pages >= MIN_SPINE_TEXT_PAGES };
    var W, H, back, front, spineR, backSafe, frontSafe, spineSafe, barcode, outer, hinges = [];
    if (!hc) {
      outer = BLEED;
      W = 2 * tw + spine + 2 * BLEED; H = th + 2 * BLEED;
      back = rect(BLEED, BLEED, tw, th);
      spineR = rect(BLEED + tw, 0, spine, H);
      front = rect(BLEED + tw + spine, BLEED, tw, th);
      backSafe = rect(back.x + SAFE, back.y + SAFE, tw - 2 * SAFE, th - 2 * SAFE);
      frontSafe = rect(front.x + SAFE, front.y + SAFE, tw - 2 * SAFE, th - 2 * SAFE);
      barcode = rect(back.x + tw - BARCODE.fromSpine - BARCODE.w, back.y + th - BARCODE.fromBottom - BARCODE.h, BARCODE.w, BARCODE.h);
      out.bleed = BLEED; out.wrap = 0; out.boardW = tw; out.boardH = th; out.hinge = 0;
    } else {
      var wrap = HC.wrap, bw = tw + HC.boardAddW, bh = th + HC.boardAddH, hg = HC.hinge;
      outer = wrap;
      W = 2 * wrap + 2 * bw + spine; H = 2 * wrap + bh;
      back = rect(wrap, wrap, bw, bh);
      spineR = rect(wrap + bw, 0, spine, H);
      front = rect(wrap + bw + spine, wrap, bw, bh);
      backSafe = rect(back.x + SAFE, back.y + SAFE, bw - SAFE - hg, bh - 2 * SAFE);
      frontSafe = rect(front.x + hg, front.y + SAFE, bw - SAFE - hg, bh - 2 * SAFE);
      hinges = [rect(back.x + bw - hg, back.y, hg, bh), rect(front.x, front.y, hg, bh)];
      var bcRight = backSafe.x + backSafe.w - HC.barcodeFromHinge;
      barcode = rect(bcRight - BARCODE.w, back.y + bh - HC.barcodeAboveBoard - BARCODE.h, BARCODE.w, BARCODE.h);
      out.bleed = 0; out.wrap = wrap; out.boardW = bw; out.boardH = bh; out.hinge = hg;
    }
    var sw = spine - 2 * SPINE_TEXT_INSET;
    spineSafe = sw > 0.02 ? rect(spineR.x + SPINE_TEXT_INSET, back.y + SAFE, sw, back.h - 2 * SAFE) : null;
    var backFull = rect(0, 0, spineR.x, H);
    var frontFull = rect(spineR.x + spine, 0, W - spineR.x - spine, H);
    var wrapFull = rect(0, 0, W, H);
    if (setup.rtl) {
      /* Right-to-left books: mirror the whole layout, so the front is left of the spine and the
         barcode sits at the lower left of the back cover. */
      back = mirror(back, W); front = mirror(front, W); spineR = mirror(spineR, W);
      backSafe = mirror(backSafe, W); frontSafe = mirror(frontSafe, W); spineSafe = mirror(spineSafe, W);
      barcode = mirror(barcode, W); backFull = mirror(backFull, W); frontFull = mirror(frontFull, W);
      hinges = hinges.map(function (h2) { return mirror(h2, W); });
    }
    out.W = W; out.H = H; out.spine = spine;
    out.back = back; out.front = front; out.spineRect = spineR;
    out.backSafe = backSafe; out.frontSafe = frontSafe; out.spineSafe = spineSafe;
    out.barcode = barcode; out.hinges = hinges;
    out.regions = { back: backFull, front: frontFull, wrap: wrapFull, spine: spineR };
    out.px = { W: px(W), H: px(H), spine: px(spine) };
    out.spineTextInset = SPINE_TEXT_INSET;
    /* warnings */
    var lim = (LIMITS[binding] || {})[paper.id];
    if (!lim) out.warnings.push({ level: "error", text: "KDP does not offer " + paper.label.toLowerCase() + " in hardcover." });
    else if (pages < lim[0] || pages > lim[1]) out.warnings.push({ level: "error", text: "KDP " + binding + " with " + paper.label.toLowerCase() + " takes " + lim[0] + " to " + lim[1] + " pages." });
    if (hc && !isHcTrim(tw, th)) out.warnings.push({ level: "error", text: "KDP hardcover only comes in 5.5 × 8.5, 6 × 9, 6.14 × 9.21, 7 × 10 and 8.25 × 11 in." });
    if (!hc && (tw < CUSTOM_LIMITS.minW - 1e-6 || tw > CUSTOM_LIMITS.maxW + 1e-6 || th < CUSTOM_LIMITS.minH - 1e-6 || th > CUSTOM_LIMITS.maxH + 1e-6))
      out.warnings.push({ level: "error", text: "KDP paperback trim must be 4–8.5 in wide and 6–11.69 in tall." });
    if (!out.spineTextAllowed) out.warnings.push({ level: "info", text: "Under " + MIN_SPINE_TEXT_PAGES + " pages: KDP rejects covers with spine text." });
    return out;
  }
  function isHcTrim(w, h) {
    for (var i = 0; i < HC_TRIMS.length; i++) { var t = trimById(HC_TRIMS[i]); if (Math.abs(t.w - w) < 0.005 && Math.abs(t.h - h) < 0.005) return true; }
    return false;
  }
  function toUnits(inches, units, d) { return units === "mm" ? r(inches * MM, d == null ? 2 : d) : r(inches, d == null ? 3 : d); }
  function fmt(inches, units) { return toUnits(inches, units) + (units === "mm" ? " mm" : " in"); }
  function fromUnits(v, units) { return units === "mm" ? Number(v) / MM : Number(v); }

  var api = { MM: MM, BLEED: BLEED, SAFE: SAFE, SPINE_TEXT_INSET: SPINE_TEXT_INSET, HC: HC, BARCODE: BARCODE, DPI: DPI,
    MIN_SPINE_TEXT_PAGES: MIN_SPINE_TEXT_PAGES, PAPERS: PAPERS, TRIMS: TRIMS, HC_TRIMS: HC_TRIMS, LIMITS: LIMITS,
    CUSTOM_LIMITS: CUSTOM_LIMITS, paperById: paperById, trimById: trimById, trimLabel: trimLabel, compute: compute,
    px: px, pxRect: pxRect, toUnits: toUnits, fmt: fmt, fromUnits: fromUnits, round: r };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else { root.CBB = root.CBB || {}; root.CBB.CoverKDP = api; }
})(typeof window !== "undefined" ? window : globalThis);
