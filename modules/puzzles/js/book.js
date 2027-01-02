/* Cosy Puzzle Creator — Book mode: KDP trim sizes, bleed, gutter margins, puzzles per page,
   title page, numbered puzzles, page numbers, answer key, and a crisp vector PDF. */
(function (root) {
  const NS = (root.CBBP = root.CBBP || {});
  const BLEED = 0.125;
  /* Hook points for add-on modules (graded Sudoku, flip-book corner, saved PDF stamp). See MODULES.md "Puzzle Creator hooks". */
  const H = (NS.bookHooks = NS.bookHooks || {});
  ["planDiff", "beforeBuild", "prePuzzle", "geom", "afterPage", "pdfDoc", "layout", "puzzleBox", "afterPuzzle"].forEach((k) => { H[k] = H[k] || []; });

  const SHELL_TRIMS = root.CBB && root.CBB.KDP && Array.isArray(root.CBB.KDP.TRIMS) ? root.CBB.KDP.TRIMS : null;
  const TRIMS = SHELL_TRIMS ? SHELL_TRIMS.map((t) => ({ id: t.id, w: t.w, h: t.h, label: t.label || `${t.w} × ${t.h} in` })) : [
    { id: "5x8", w: 5, h: 8 }, { id: "5.25x8", w: 5.25, h: 8 }, { id: "5.5x8.5", w: 5.5, h: 8.5 },
    { id: "6x9", w: 6, h: 9 }, { id: "6.14x9.21", w: 6.14, h: 9.21 }, { id: "7x10", w: 7, h: 10 },
    { id: "7.5x9.25", w: 7.5, h: 9.25 }, { id: "8x10", w: 8, h: 10 }, { id: "8.25x8.25", w: 8.25, h: 8.25 },
    { id: "8.5x8.5", w: 8.5, h: 8.5 }, { id: "8.5x11", w: 8.5, h: 11 }
  ].map((t) => Object.assign(t, { label: `${t.w} × ${t.h} in` }));
  const trimById = (id) => TRIMS.find((t) => t.id === id) || TRIMS.find((t) => t.id === "8x10");

  function kdpInside(pages) {                  // KDP minimum inside (gutter) margin by page count
    if (pages <= 150) return 0.375; if (pages <= 300) return 0.5; if (pages <= 500) return 0.625;
    if (pages <= 700) return 0.75; return 0.875;
  }
  const PLANS = [
    ["easy", "All Easy"], ["medium", "All Medium"], ["hard", "All Hard"], ["expert", "All Expert"],
    ["ramp", "Gentle climb: Easy → Medium → Hard"], ["ramp4", "Full climb: Easy → Expert"], ["mix", "Mixed (shuffled Easy, Medium, Hard)"]
  ];

  function defaultConfig() {
    return {
      title: "Cosy Sudoku", subtitle: "100 relaxing puzzles with solutions", author: "", seed: "cosy-" + Math.floor(1000 + Math.random() * 9000),
      trimId: "8x10", bleed: false, outer: 0.5, gutterExtra: 0.25, fontSet: "fredoka", palette: "cosy",
      answerKey: true, howTo: true, closing: "Thank you for solving with us! If this book brought you a cosy moment, a short review would mean the world to a small publisher.",
      sets: [{ type: "sudoku", params: { size: 9, largePrint: false, symmetric: false }, count: 100, plan: "ramp", perPage: 2, solPerPage: 6 }]
    };
  }
  function defaultParams(typeId) {
    const t = NS.types[typeId], o = {};
    for (const f of t.fields) o[f.key] = Array.isArray(f.default) ? f.default.slice() : f.default;
    return o;
  }

  /* ---------- plan ---------- */
  function diffFor(plan, i, n, rng, avail) {
    const A = avail || ["easy", "medium", "hard", "expert"];
    const pick = (d) => (A.includes(d) ? d : A[Math.min(A.length - 1, ["easy", "medium", "hard", "expert"].indexOf(d))]);
    if (["easy", "medium", "hard", "expert"].includes(plan)) return pick(plan);
    if (plan === "ramp") return pick(["easy", "medium", "hard"][Math.min(2, Math.floor((i / n) * 3))]);
    if (plan === "ramp4") return pick(["easy", "medium", "hard", "expert"][Math.min(3, Math.floor((i / n) * 4))]);
    const r = rng.next();
    return pick(r < 0.4 ? "easy" : r < 0.8 ? "medium" : "hard");
  }
  function planPuzzles(cfg) {
    const out = []; let number = 0;
    cfg.sets.forEach((s, si) => {
      const rng = NS.RNG(cfg.seed + "|plan|" + si);
      const t = NS.types[s.type];
      for (let i = 0; i < s.count; i++) {
        number++;
        out.push({
          setIndex: si, idx: i, number, type: s.type,
          diff: H.planDiff.reduce((d, h) => d || h(s, i, cfg), null) || diffFor(s.plan, i, s.count, rng, t.difficulties),
          seed: `${cfg.seed}|${s.type}|${si}|${i}`
        });
      }
    });
    return out;
  }

  /* ---------- geometry ---------- */
  function sheetFor(cfg) {
    const t = trimById(cfg.trimId);
    return { trim: t, w: t.w + (cfg.bleed ? BLEED : 0), h: t.h + (cfg.bleed ? BLEED * 2 : 0) };
  }
  function pageGeom(cfg, index, total) {
    const sh = sheetFor(cfg), t = sh.trim;
    const recto = index % 2 === 0;                       // page 1 is a right-hand page
    const tx = cfg.bleed ? (recto ? 0 : BLEED) : 0, ty = cfg.bleed ? BLEED : 0;
    const outer = Math.max(0.25, +cfg.outer || 0.5);
    const gutter = kdpInside(total) + Math.max(0, +cfg.gutterExtra || 0);
    const left = recto ? gutter : outer, right = recto ? outer : gutter;
    const content = { x: tx + left, y: ty + outer, w: t.w - left - right, h: t.h - outer * 2 };
    return { sheet: { w: sh.w, h: sh.h }, trim: { x: tx, y: ty, w: t.w, h: t.h }, content, recto, outer, gutter, index, total };
  }
  function chooseGrid(N, box, gap) {
    let best = null;
    for (let cols = 1; cols <= N; cols++) {
      const rows = Math.ceil(N / cols);
      const cw = (box.w - gap * (cols - 1)) / cols, ch = (box.h - gap * (rows - 1)) / rows;
      const score = Math.min(cw, ch) - 0.01 * (cols * rows - N);
      if (!best || score > best.score) best = { cols, rows, cw, ch, score };
    }
    return best;
  }
  function cellRects(perPage, box, gap = 0.22) {
    if (perPage === 1) return [box];
    if (perPage === 2) {
      if (box.w > box.h * 1.25) { const w = (box.w - gap) / 2; return [{ x: box.x, y: box.y, w, h: box.h }, { x: box.x + w + gap, y: box.y, w, h: box.h }]; }
      const h = (box.h - gap) / 2; return [{ x: box.x, y: box.y, w: box.w, h }, { x: box.x, y: box.y + h + gap, w: box.w, h }];
    }
    const w = (box.w - gap) / 2, h = (box.h - gap) / 2;
    return [{ x: box.x, y: box.y, w, h }, { x: box.x + w + gap, y: box.y, w, h }, { x: box.x, y: box.y + h + gap, w, h }, { x: box.x + w + gap, y: box.y + h + gap, w, h }];
  }
  function headerH(cellBox, perPage) { return perPage === 1 ? 0.5 : perPage === 2 ? 0.4 : 0.34; }
  function headerFont(perPage) { return perPage === 1 ? 17 : perPage === 2 ? 14 : 11.5; }

  /* typical body box of a puzzle cell (used to size mazes and warn about tiny text) */
  function bodyBoxFor(cfg, set) {
    const g = pageGeom(cfg, 2, 60);        // typical interior page
    const rects = cellRects(set.perPage, g.content);
    const r = rects[0], hh = headerH(r, set.perPage);
    return { x: 0, y: 0, w: r.w, h: r.h - hh - 0.06 };
  }

  /* ---------- decorative bits ---------- */
  function sprinkle(P, pal, cx, cy, w, n) {
    for (let i = 0; i < n; i++) {
      const x = cx - w / 2 + (w * i) / (n - 1 || 1);
      if (i % 2) NS.heart(P, x, cy, 0.09, { fill: pal.accent2 });
      else NS.star(P, x, cy, 0.1, { fill: pal.soft, stroke: pal.accent, lw: 0.6 });
    }
  }
  function pageNumber(P, cfg, g, pal, n) {
    const y = g.trim.y + g.trim.h - g.outer / 2 + 0.05;
    const cx = g.content.x + g.content.w / 2;
    P.text(String(n), cx, y, { size: 10, align: "center", base: "mid", font: "body", color: pal.muted });
    NS.heart(P, cx - 0.28, y - 0.005, 0.045, { fill: pal.accent2 });
    NS.heart(P, cx + 0.28, y - 0.005, 0.045, { fill: pal.accent2 });
  }
  function fitTitle(P, text, maxW, maxH, startSize, o) {
    for (let s = startSize; s >= 14; s -= 1) {
      const lines = NS.wrapText(P, text, maxW, s, o);
      const lh = (s * 1.12) / 72;
      if (lines.length * lh <= maxH && lines.every((l) => P.measure(l, s, o) <= maxW)) return { size: s, lines, lh };
    }
    const s = 14; return { size: s, lines: NS.wrapText(P, text, maxW, s, o), lh: (s * 1.12) / 72 };
  }

  /* ---------- page drawers ---------- */
  function titlePage(cfg, g, P, pal) {
    const T = g.trim, inset = 0.32;
    const x = T.x + inset, y = T.y + inset, w = T.w - inset * 2, h = T.h - inset * 2;
    P.rect(x, y, w, h, { stroke: pal.accent, lw: 2.2, r: 0.3 });
    P.rect(x + 0.1, y + 0.1, w - 0.2, h - 0.2, { stroke: pal.accent2, lw: 0.8, r: 0.24, dash: [0.04, 0.05] });
    const cx = T.x + T.w / 2;
    sprinkle(P, pal, cx, y + 0.65, Math.min(2.6, w * 0.5), 7);
    const tb = { w: w - 0.9, h: h * 0.34 };
    const f = fitTitle(P, cfg.title || "Puzzle Book", tb.w, tb.h, 56, { font: "head", bold: true });
    let ty = y + h * 0.22 + f.lh;
    f.lines.forEach((ln, i) => P.text(ln, cx, ty + i * f.lh, { size: f.size, align: "center", font: "head", bold: true, color: pal.ink }));
    let cy = ty + (f.lines.length - 1) * f.lh + 0.55;
    if (cfg.subtitle) {
      const sl = NS.wrapText(P, cfg.subtitle, w - 1.1, 17, { font: "body" });
      sl.forEach((ln, i) => P.text(ln, cx, cy + i * 0.32, { size: 17, align: "center", font: "body", color: pal.accent }));
      cy += sl.length * 0.32 + 0.2;
    }
    // little cosy badge: tiny 3x3 puzzle grid with a heart
    const gs = Math.min(1.5, w * 0.3), gx = cx - gs / 2, gy = Math.min(cy + 0.25, y + h - 2.6);
    P.rect(gx, gy, gs, gs, { fill: pal.light, stroke: pal.grid, lw: 1.6, r: 0.12 });
    for (let i = 1; i < 3; i++) { P.line(gx + (gs * i) / 3, gy + 0.06, gx + (gs * i) / 3, gy + gs - 0.06, { lw: 0.8, color: pal.thin, cap: "round" }); P.line(gx + 0.06, gy + (gs * i) / 3, gx + gs - 0.06, gy + (gs * i) / 3, { lw: 0.8, color: pal.thin, cap: "round" }); }
    NS.heart(P, gx + gs / 2, gy + gs / 2, gs * 0.13, { fill: pal.accent });
    NS.star(P, gx + gs / 6, gy + gs / 6, gs * 0.09, { fill: pal.accent2 });
    NS.star(P, gx + (gs * 5) / 6, gy + (gs * 5) / 6, gs * 0.09, { fill: pal.accent2 });
    const kinds = cfg.sets.map((s) => NS.types[s.type].label);
    const uniq = [...new Set(kinds)];
    P.text(uniq.join("  ·  "), cx, gy + gs + 0.4, { size: 11, align: "center", font: "head", color: pal.muted });
    if (cfg.author) P.text("by " + cfg.author, cx, y + h - 0.65, { size: 16, align: "center", font: "head", color: pal.ink });
    sprinkle(P, pal, cx, y + h - 0.28, Math.min(1.8, w * 0.35), 5);
  }

  function howToPage(cfg, g, P, pal) {
    const c = g.content; let y = c.y + 0.1;
    P.text("How to play", c.x + c.w / 2, y + 0.3, { size: 28, align: "center", font: "head", bold: true, color: pal.ink });
    sprinkle(P, pal, c.x + c.w / 2, y + 0.62, 1.6, 5); y += 1.0;
    const secs = [], seen = new Set();
    for (const s of cfg.sets) {
      const key = s.type + JSON.stringify(s.params.size || s.params.shape || ""); if (seen.has(key)) continue; seen.add(key);
      const t = NS.types[s.type];
      let label = t.label;
      if (s.type === "sudoku") label += ` (${s.params.size}×${s.params.size})`;
      if (s.type === "maze") label += s.params.shape === "circle" ? " (circular)" : " (rectangular)";
      secs.push({ label, lines: t.howTo(s.params) });
    }
    const room = c.y + c.h - 1.9 - y;                         // keep the difficulty legend and name line clear
    const heightAt = (sz) => { const l = (sz * 1.45) / 72; let h = 0; for (const sec of secs) { h += 0.5; for (const line of sec.lines) h += NS.wrapText(P, line, c.w - 0.35, sz, { font: "body" }).length * l + l * 0.25; h += 0.18; } return h; };
    let size = cfg.sets.some((s) => s.params && s.params.largePrint) ? 15 : 13;
    while (size > 7.5 && heightAt(size) > room) size -= 0.5;
    const lh = (size * 1.45) / 72;
    for (const sec of secs) {
      if (y + 0.5 + lh > c.y + c.h - 1.9) break;
      P.rect(c.x, y - 0.02, c.w, 0.36, { fill: pal.light, r: 0.1 });
      P.text(sec.label, c.x + 0.15, y + 0.16, { size: Math.min(size + 3, 16), font: "head", bold: true, base: "mid", color: pal.accent });
      y += 0.5;
      for (const line of sec.lines) {
        const ls = NS.wrapText(P, line, c.w - 0.35, size, { font: "body" });
        ls.forEach((ln, i) => { P.text(ln, c.x + (i ? 0.35 : 0.2), y + lh * 0.8, { size, font: "body", color: pal.ink }); if (i === 0) NS.heart(P, c.x + 0.07, y + lh * 0.45, 0.04, { fill: pal.accent2 }); y += lh; });
        y += lh * 0.25;
      }
      y += 0.18;
    }
    // difficulty legend
    const ly = Math.min(c.y + c.h - 1.5, y + 0.1);
    P.text("Difficulty", c.x, ly, { size: 13, font: "head", bold: true, color: pal.ink });
    ["easy", "medium", "hard", "expert"].forEach((d, i) => {
      const x = c.x + i * (c.w / 4);
      for (let k = 0; k < 4; k++) NS.star(P, x + 0.09 + k * 0.2, ly + 0.36, 0.085, k < NS.diffStars[d] ? { fill: pal.accent } : { stroke: pal.accent, lw: 0.6 });
      P.text(NS.diffLabel[d], x, ly + 0.68, { size: 10.5, font: "body", color: pal.ink });
    });
    P.text("This book belongs to:", c.x, c.y + c.h - 0.35, { size: 13, font: "head", color: pal.ink });
    P.line(c.x + 2.1, c.y + c.h - 0.34, c.x + c.w, c.y + c.h - 0.34, { lw: 1, color: pal.grid, cap: "round" });
  }

  function drawStars(P, pal, xRight, y, n, r) {
    for (let k = 0; k < 4; k++) NS.star(P, xRight - (3 - k) * r * 2.3 - r, y, r, k < n ? { fill: pal.accent } : { stroke: pal.accent, lw: 0.5 });
  }
  function puzzlePage(cfg, g, P, pal, items, set, multi) {
    const rects = cellRects(set.perPage, g.content);
    items.forEach((p, i) => {
      const r = rects[i];
      const hh = headerH(r, set.perPage), fs = headerFont(set.perPage);
      P.tag && P.tag({ puzzle: p.number, kind: "puzzle" });
      const t = NS.types[p.type];
      P.text(`Puzzle ${p.number}`, r.x, r.y + hh * 0.55, { size: fs, font: "head", bold: true, base: "mid", color: pal.ink });
      const lw = P.measure(`Puzzle ${p.number}`, fs, { font: "head", bold: true });
      const sr = (fs * 0.5) / 72 + 0.02, starsW = 4 * sr * 2.3;
      const maxW = r.w - lw - starsW - 0.4;
      let ts = fs * 0.82, title = p.title ? ((multi && p.title !== t.label ? t.label + " - " : "") + p.title) : (multi ? t.label : "");
      if (title && P.measure(title, ts, { font: "head" }) > maxW && p.title) title = p.title;
      while (title && ts > 6.5 && P.measure(title, ts, { font: "head" }) > maxW) ts -= 0.5;
      if (title && P.measure(title, ts, { font: "head" }) > maxW) title = "";
      if (title) P.text(title, r.x + lw + 0.2 + (maxW) / 2, r.y + hh * 0.55, { size: ts, font: "head", align: "center", base: "mid", color: pal.accent });
      const dl = p.type === "sudoku" ? p.label : p.diff;
      drawStars(P, pal, r.x + r.w, r.y + hh * 0.55, NS.diffStars[dl], fs * 0.5 / 72 * 1.0 + 0.02);
      P.line(r.x, r.y + hh * 0.95, r.x + r.w, r.y + hh * 0.95, { lw: 0.8, color: pal.accent2, cap: "round" });
      let body = { x: r.x, y: r.y + hh + 0.04, w: r.w, h: r.h - hh - 0.04 };
      const slot = body;
      body = H.puzzleBox.reduce((b, h) => h(b, p, set, cfg, { pal, solution: false, slot: r }) || b, body);
      t.draw(P, p, body, { pal, solution: false });
      H.afterPuzzle.forEach((h) => h(P, p, slot, body, set, cfg, g, pal));
    });
    P.tag && P.tag(null);
  }
  function solutionPage(cfg, g, P, pal, items, set, multi, first) {
    const c = g.content;
    const top = 0.4;
    P.text("Answer Key", c.x, c.y + 0.14, { size: 15, font: "head", bold: true, base: "mid", color: pal.accent });
    P.line(c.x, c.y + 0.32, c.x + c.w, c.y + 0.32, { lw: 0.8, color: pal.accent2, cap: "round" });
    const box = { x: c.x, y: c.y + top, w: c.w, h: c.h - top };
    const gr = chooseGrid(set.solPerPage, box, 0.18);
    items.forEach((p, i) => {
      const col = i % gr.cols, row = Math.floor(i / gr.cols);
      const cx = box.x + col * (gr.cw + 0.18), cy = box.y + row * (gr.ch + 0.18);
      const lh = 0.24;
      P.tag && P.tag({ puzzle: p.number, kind: "solution" });
      P.text(`Puzzle ${p.number}`, cx + gr.cw / 2, cy + lh * 0.55, { size: 9.5, font: "head", bold: true, align: "center", base: "mid", color: pal.ink });
      let sb = { x: cx, y: cy + lh, w: gr.cw, h: gr.ch - lh };
      sb = H.puzzleBox.reduce((b, h) => h(b, p, set, cfg, { pal, solution: true, mini: true }) || b, sb);
      NS.types[p.type].draw(P, p, sb, { pal, solution: true, mini: true });
    });
    P.tag && P.tag(null);
  }
  function dividerPage(cfg, g, P, pal, text, sub) {
    const c = g.content, cx = c.x + c.w / 2, cy = c.y + c.h / 2;
    sprinkle(P, pal, cx, cy - 1.0, Math.min(3, c.w * 0.6), 9);
    P.text(text, cx, cy, { size: 38, align: "center", font: "head", bold: true, color: pal.ink });
    if (sub) NS.wrapText(P, sub, c.w - 1, 14, { font: "body" }).forEach((l, i) => P.text(l, cx, cy + 0.6 + i * 0.3, { size: 14, align: "center", font: "body", color: pal.accent }));
    sprinkle(P, pal, cx, cy + 1.7, Math.min(3, c.w * 0.6), 9);
  }
  function endPage(cfg, g, P, pal) {
    const c = g.content, cx = c.x + c.w / 2, cy = c.y + c.h * 0.4;
    NS.heart(P, cx, cy - 1.0, 0.4, { fill: pal.accent2, stroke: pal.accent, lw: 1.2 });
    P.text("You did it!", cx, cy, { size: 34, align: "center", font: "head", bold: true, color: pal.ink });
    NS.wrapText(P, cfg.closing || "", c.w - 1.0, 13, { font: "body" }).forEach((l, i) => P.text(l, cx, cy + 0.6 + i * 0.3, { size: 13, align: "center", font: "body", color: pal.ink }));
    sprinkle(P, pal, cx, cy + 2.2, Math.min(3, c.w * 0.6), 9);
  }
  function notesPage(cfg, g, P, pal) {
    const c = g.content;
    P.text("Notes", c.x + c.w / 2, c.y + 0.25, { size: 22, font: "head", bold: true, align: "center", base: "mid", color: pal.accent });
    for (let y = c.y + 0.75; y < c.y + c.h; y += 0.36) P.line(c.x, y, c.x + c.w, y, { lw: 0.6, color: pal.soft, cap: "round" });
  }

  /* ---------- layout: list of pages, each {kind, draw(P, g)} ---------- */
  function layoutPages(cfg, puzzles) {
    const multi = cfg.sets.length > 1;
    const pages = [];
    const bySet = cfg.sets.map((s, si) => puzzles.filter((p) => p.setIndex === si));
    const nonBlank = (draw, kind, extra) => pages.push(Object.assign({ kind, draw }, extra || {}));
    nonBlank((g, P, pal) => titlePage(cfg, g, P, pal), "title", { number: false });
    nonBlank((g, P, pal) => howToPage(cfg, g, P, pal), "howto", { number: false });
    cfg.sets.forEach((s, si) => {
      const list = bySet[si];
      for (let i = 0; i < list.length; i += s.perPage) {
        const items = list.slice(i, i + s.perPage);
        nonBlank((g, P, pal) => puzzlePage(cfg, g, P, pal, items, s, multi), "puzzles", { number: true, puzzles: items.map((p) => p.number) });
      }
    });
    if (cfg.answerKey) {
      nonBlank((g, P, pal) => dividerPage(cfg, g, P, pal, "Answer Key", "Solutions for every puzzle, in order"), "divider", { number: false });
      cfg.sets.forEach((s, si) => {
        const list = bySet[si];
        for (let i = 0; i < list.length; i += s.solPerPage) {
          const items = list.slice(i, i + s.solPerPage);
          nonBlank((g, P, pal) => solutionPage(cfg, g, P, pal, items, s, multi, i === 0), "solutions", { number: true, puzzles: items.map((p) => p.number) });
        }
      });
    }
    nonBlank((g, P, pal) => endPage(cfg, g, P, pal), "end", { number: false });
    H.layout.forEach((h) => h(cfg, pages, puzzles));
    while (pages.length < 24 || pages.length % 2) nonBlank((g, P, pal) => notesPage(cfg, g, P, pal), "notes", { number: false });
    return pages;
  }

  function renderPage(P, cfg, pages, index, totalOverride) {
    const pal = NS.palettes[cfg.palette] || NS.palettes.cosy;
    const g = pageGeom(cfg, index, totalOverride || pages.length);
    const page = pages[index];
    H.geom.forEach((h) => h(cfg, g, page, pages));
    page.draw(g, P, pal);
    if (page.number) pageNumber(P, cfg, g, pal, index + 1);
    H.afterPage.forEach((h) => h(P, cfg, pages, index, g));
    return g;
  }

  /* ---------- warnings ---------- */
  function planWarnings(cfg) {
    const w = [], pages = estimatePages(cfg);
    cfg.sets.forEach((s, si) => {
      const t = NS.types[s.type], body = bodyBoxFor(cfg, s);
      let mn = t.minPt ? t.minPt(s.params, body) : 12;
      const lim = s.params && s.params.largePrint ? 12 : 8;
      if (mn < lim) w.push(`${t.label}: with ${s.perPage} per page on this trim size the smallest text is about ${mn.toFixed(1)}pt - that is tiny to print. Try fewer puzzles per page or a bigger trim.`);
    });
    if (pages > 828) w.push(`${pages} pages is over KDP's 828-page limit for paperbacks.`);
    if (pages < 24) w.push("KDP needs at least 24 pages - blank Notes pages will be added at the end.");
    return w;
  }
  function estimatePages(cfg) {
    let n = 3;                                              // title, how-to, end page
    for (const s of cfg.sets) { n += Math.ceil(s.count / s.perPage); if (cfg.answerKey) n += Math.ceil(s.count / s.solPerPage); }
    if (cfg.answerKey) n += 1;
    n = Math.max(24, n); if (n % 2) n++;
    return n;
  }

  /* ---------- generation (async, with progress) ---------- */
  const tick = () => (NS.yieldToBrowser ? NS.yieldToBrowser() : new Promise((r) => setTimeout(r, 0)));
  async function generatePuzzles(cfg, onProgress, cancel) {
    const specs = planPuzzles(cfg), out = [];
    if (onProgress) onProgress(0, specs.length, "Making puzzle 1 of " + specs.length);
    await tick();
    for (let k = 0; k < specs.length; k++) {
      if (cancel && cancel.cancelled) throw new Error("cancelled");
      const sp = specs[k], set = cfg.sets[sp.setIndex], t = NS.types[sp.type];
      const body = bodyBoxFor(cfg, set);
      const params = Object.assign({}, set.params, { _index: sp.idx, _bookSeed: cfg.seed });
      let p = H.prePuzzle.reduce((x, h) => x || h(cfg, sp, set), null);
      if (!p) try { p = t.generate(params, sp.diff, sp.seed, { aspect: body.w / body.h, index: sp.idx }); }
      catch (e) { throw new Error(`${t.label} #${sp.number}: ${e.message}`); }
      p.number = sp.number; p.setIndex = sp.setIndex; p.title = p.title || "";
      p.check = t.verify(p);
      out.push(p);
      if (onProgress) onProgress(k + 1, specs.length, "Making puzzle " + (k + 1) + " of " + specs.length);
      await tick();
    }
    if (onProgress) onProgress(specs.length, specs.length, "Puzzles done");
    return out;
  }
  async function buildBook(cfg, onProgress, cancel) {
    for (const h of H.beforeBuild) await h(cfg, onProgress, cancel);
    const puzzles = await generatePuzzles(cfg, onProgress, cancel);
    const pages = layoutPages(cfg, puzzles);
    const bad = puzzles.filter((p) => !p.check.ok);
    return { cfg, puzzles, pages, checks: { total: puzzles.length, ok: puzzles.length - bad.length, bad: bad.map((p) => ({ number: p.number, type: p.type, msg: p.check.msg })) } };
  }

  /* ---------- PDF ---------- */
  async function buildPdf(book, JS, onProgress, cancel) {
    const cfg = book.cfg;
    const sh = sheetFor(cfg);
    const doc = new JS({ unit: "in", format: [sh.w, sh.h], orientation: sh.w > sh.h ? "landscape" : "portrait", compress: true, putOnlyUsedFonts: true });
    const { fs, names } = await NS.registerPdfFonts(doc, cfg.fontSet);
    const P = NS.pdfPainter(doc, fs, names);
    doc.setProperties({ title: cfg.title, author: cfg.author || "", subject: "Puzzle book interior", creator: "Cosy Book Builder - Puzzle Creator" });
    H.pdfDoc.forEach((h) => h(doc, cfg, book));
    const n = book.pages.length;
    for (let i = 0; i < n; i++) {
      if (cancel && cancel.cancelled) throw new Error("cancelled");
      if (i) doc.addPage([sh.w, sh.h], sh.w > sh.h ? "landscape" : "portrait");
      renderPage(P, cfg, book.pages, i);
      if (onProgress) onProgress(i + 1, n, "Drawing page " + (i + 1) + " of " + n);
      await tick();
    }
    if (onProgress) onProgress(n, n, "Finishing PDF");
    await tick();
    return doc;
  }

  NS.book = {
    TRIMS, trimById, PLANS, BLEED, kdpInside, defaultConfig, defaultParams, planPuzzles, sheetFor, pageGeom, chooseGrid, cellRects,
    layoutPages, renderPage, planWarnings, estimatePages, generatePuzzles, buildBook, buildPdf, bodyBoxFor
  };
})(typeof window !== "undefined" ? window : globalThis);
