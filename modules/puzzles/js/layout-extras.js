/* Puzzle Creator add-on: Grid size scale, the Notes workspace under 1-per-page puzzles, and a custom How to Play text.
   Settings live in the Puzzle Creator config (cfg.gridScale, cfg.notesArea, cfg.howToText), which is saved in the project.
   At the defaults (100%, and empty How to Play) nothing changes except the 1-per-page grid moving up (Lisa's request). */
(function (root) {
  const NS = (root.CBBP = root.CBBP || {}), B = NS.book, H = NS.bookHooks;
  if (!B || !H || !NS.ui) return;
  const SQUARE = new Set(["sudoku", "kakuro"]);
  const scaleOf = (cfg) => Math.max(60, Math.min(110, +cfg.gridScale || 100)) / 100;
  const notesOf = (cfg) => (cfg.notesArea == null ? "lines" : cfg.notesArea);

  /* ---------- grid size + move 1-per-page grids up ---------- */
  H.puzzleBox.push((body, p, set, cfg, o) => {
    const s = scaleOf(cfg);
    if (o.solution) {                                   // answers: same scale, kept centred
      if (s === 1) return body;
      const w = body.w * s, h = body.h * s;
      return { x: body.x + (body.w - w) / 2, y: body.y + (body.h - h) / 2, w, h };
    }
    const top = set.perPage === 1;
    if (!top && s === 1) return body;
    if (SQUARE.has(p.type)) {
      const side = Math.min(body.w, body.h), side2 = Math.min(side * s, body.w, body.h);
      return { x: body.x + (body.w - side2) / 2, y: top ? body.y + 0.06 : body.y + (body.h - side2) / 2, w: side2, h: side2 };
    }
    const w = Math.min(body.w * s, body.w), h = Math.min(body.h * s, body.h);
    return { x: body.x + (body.w - w) / 2, y: top ? body.y + 0.06 : body.y + (body.h - h) / 2, w, h };
  });

  /* ---------- notes workspace (1 per page only) ---------- */
  H.afterPuzzle.push((P, p, slot, body, set, cfg, g, pal) => {
    const mode = notesOf(cfg);
    if (mode === "off" || set.perPage !== 1) return;
    const bottom = body.y + body.h;
    const limit = g.content.y + g.content.h;            // content already respects margins and the flip-book corner
    const y0 = bottom + 0.42, y1 = limit - 0.05;
    if (y1 - y0 < 0.9) return;                          // too small: skip
    const x0 = slot.x + 0.05, x1 = slot.x + slot.w - 0.05;
    P.text("Notes", x0, y0 - 0.12, { size: 10.5, font: "head", bold: true, color: pal.muted || "#8A90A8" });
    if (mode === "dots") {
      const step = 0.25;
      for (let y = y0 + 0.1; y <= y1; y += step) for (let x = x0 + 0.1; x <= x1; x += step) P.circle ? P.circle(x, y, 0.012, { fill: "#C9CDD6" }) : P.rect(x, y, 0.02, 0.02, { fill: "#C9CDD6" });
    } else {
      const step = 0.32;
      for (let y = y0 + step; y <= y1; y += step) P.line(x0, y, x1, y, { lw: 0.6, color: "#D3D6DE", cap: "round" });
    }
  });

  /* ---------- custom How to Play ---------- */
  function parseBlocks(text) {
    const out = []; let para = [];
    const flush = () => { if (para.length) out.push({ kind: "p", text: para.join(" ") }); para = []; };
    for (const raw of String(text).replace(/\r/g, "").split("\n")) {
      const line = raw.trim();
      if (!line) { flush(); continue; }
      if (line.startsWith("#")) { flush(); out.push({ kind: "h", text: line.replace(/^#+\s*/, "") }); continue; }
      para.push(line);
    }
    flush(); return out;
  }
  const SIZE = 13, LH = (SIZE * 1.45) / 72;
  function layoutLines(P, cfg, c) {
    const blocks = parseBlocks(cfg.howToText), rows = [];
    for (const b of blocks) {
      if (b.kind === "h") { rows.push({ kind: "h", text: b.text, h: 0.42 }); continue; }
      const ls = NS.wrapText(P, b.text, c.w - 0.35, SIZE, { font: "body" });
      ls.forEach((ln, i) => rows.push({ kind: "l", text: ln, first: i === 0, h: LH }));
      rows.push({ kind: "gap", h: LH * 0.7 });
    }
    return rows;
  }
  function paginate(P, cfg, g) {
    const c = g.content, top = 1.0, avail = c.h - top - 0.2;
    const rows = layoutLines(P, cfg, c), pages = []; let cur = [], h = 0;
    for (const r of rows) {
      if (h + r.h > avail && cur.length) { pages.push(cur); cur = []; h = 0; if (r.kind === "gap") continue; }
      cur.push(r); h += r.h;
    }
    if (cur.length) pages.push(cur);
    return pages.length ? pages : [[]];
  }
  function drawCustom(cfg, g, P, pal, rows, k, n) {
    const c = g.content; let y = c.y + 0.1;
    P.text(k === 0 ? "How to play" : "How to play (continued)", c.x + c.w / 2, y + 0.3, { size: k === 0 ? 28 : 22, align: "center", font: "head", bold: true, color: pal.ink });
    sprinkle(P, pal, c.x + c.w / 2, y + 0.62, 1.6, 5); y += 1.0;
    for (const r of rows) {
      if (r.kind === "h") { y += 0.06; P.rect(c.x, y - 0.02, c.w, 0.36, { fill: pal.light, r: 0.1 }); P.text(r.text, c.x + 0.15, y + 0.16, { size: 16, font: "head", bold: true, base: "mid", color: pal.accent }); }
      else if (r.kind === "l") { P.text(r.text, c.x + (r.first ? 0.2 : 0.35), y + LH * 0.8, { size: SIZE, font: "body", color: pal.ink }); if (r.first) NS.heart(P, c.x + 0.07, y + LH * 0.45, 0.04, { fill: pal.accent2 }); }
      y += r.h;
    }
  }
  // sprinkle is private to book.js; draw a small row of hearts/stars ourselves if it isn't exposed
  function sprinkle(P, pal, cx, y, w, n) {
    if (B.sprinkle) return B.sprinkle(P, pal, cx, y, w, n);
    for (let i = 0; i < n; i++) { const x = cx - w / 2 + (w * i) / (n - 1); if (i % 2) NS.heart(P, x, y, 0.09, { fill: pal.accent2 }); else NS.star(P, x, y, 0.1, { fill: pal.soft, stroke: pal.accent, lw: 0.6 }); }
  }
  H.layout.push((cfg, pages) => {
    if (!cfg.howToText || !String(cfg.howToText).trim()) return;      // empty: keep the current default page (howto-text.js fills the box before print)
    const i = pages.findIndex((p) => p.kind === "howto"); if (i < 0) return;
    const mk = (k) => ({ kind: "howto", number: false, custom: true, draw(g, P, pal) {
      // paginate with the real painter so wrapping matches the PDF exactly
      const pp = paginate(P, cfg, g); drawCustom(cfg, g, P, pal, pp[Math.min(k, pp.length - 1)] || [], k, pp.length);
    } });
    // page count: estimate with a canvas painter when available, else a character estimate
    let n = 1;
    try {
      const g = B.pageGeom(cfg, 1, 60); let P;
      if (typeof document !== "undefined") { const cv = document.createElement("canvas"); const ctx = cv.getContext("2d"); ctx.setTransform(96, 0, 0, 96, 0, 0); P = NS.canvasPainter(ctx, 96, NS.fontSets[cfg.fontSet] || NS.fontSets.fredoka); }
      else P = NS.recordPainter(NS.fontSets.fredoka);
      n = paginate(P, cfg, g).length;
    } catch (e) { n = 1; }
    const add = []; for (let k = 0; k < n; k++) add.push(mk(k));
    pages.splice(i, 1, ...add);
  });

  const SUDOKU_DEFAULT = `# Sudoku
Fill every empty square so that each row, each column and each 3×3 box contains the numbers 1 to 9 exactly once.

Every puzzle has exactly one solution and can be solved with logic alone. No guessing needed!

# Tips
Start with the rows, columns or boxes that already have the most numbers.

Use a pencil for notes, and check your work as you go. Take your time and enjoy.

Answers are at the back of the book. Happy puzzling!`;

  /* ---------- UI ---------- */
  const origMount = NS.ui.mount;
  NS.ui.mount = function (container, ctx) {
    origMount(container, ctx);
    const L = NS.ui.live; if (!L) return;
    const root = L.root, cfg = L.cfg;
    const per = root.querySelector("#pz_fPerPage");
    const grid = per && per.closest(".pz-grid2");
    if (grid) {
      const box = document.createElement("div"); box.className = "pz-wide"; box.id = "pz_extras"; box.style.gridColumn = "1 / -1";
      box.innerHTML = `<p class="pz-lbl" id="pz_extrasHead">Print size &amp; notes</p>
        <p class="pz-hint">This scales how large the puzzle prints on the page. It is not the word search or Sudoku Grid size in Pick your puzzles.</p>
        <div class="pz-grid2">
        <label>Print scale <span style="display:flex;gap:8px;align-items:center"><input id="pz_gridScale" type="range" min="60" max="110" step="5" style="flex:1"><input id="pz_gridScaleN" type="number" min="60" max="110" step="5" style="width:64px">%</span></label>
        <label>Notes area (1 puzzle per page) <select id="pz_notesArea"><option value="off">Off</option><option value="lines">Lines</option><option value="dots">Dot grid</option></select></label></div>`;
      grid.appendChild(box);
      const r = box.querySelector("#pz_gridScale"), n = box.querySelector("#pz_gridScaleN"), na = box.querySelector("#pz_notesArea");
      const sync = () => {
        const v = Math.round(scaleOf(cfg) * 100); r.value = v; n.value = v; na.value = notesOf(cfg);
        const s = L.cfg.sets[L.sel] || L.cfg.sets[0];
        const notesLab = na.closest("label");
        if (notesLab) notesLab.hidden = !(s && +s.perPage === 1);
      };
      const setS = (v) => { cfg.gridScale = Math.max(60, Math.min(110, Math.round(+v || 100))); sync(); L.changed(false); };
      r.oninput = () => setS(r.value); n.onchange = () => setS(n.value);
      na.onchange = () => { cfg.notesArea = na.value; L.changed(false); };
      sync();
      const iv = setInterval(() => { if (!document.body.contains(box)) return clearInterval(iv); if (!box.contains(document.activeElement)) sync(); }, 1500);
      root.addEventListener("click", () => setTimeout(sync, 0));
      root.addEventListener("change", () => setTimeout(sync, 0));
    }
    // keep the numbered 1 / 2 / 3 cards in order: this card goes right after "2 Book size & look"
    const cards = Array.from(root.querySelectorAll(".pz-left > .pz-card"));
    const anchor = cards.find((c) => { const n = c.querySelector(".pz-num"); return n && n.textContent.trim() === "2"; }) || cards[cards.length - 1];
    if (anchor) {
      const card = document.createElement("div"); card.className = "pz-card"; card.id = "pz_howToCard";
      card.innerHTML = `<h2><span class="pz-num">✎</span> How to Play text</h2>
        <p class="pz-hint">Type or paste your own instructions. Leave a blank line between paragraphs. Start a line with # to make a heading. Long text flows onto more pages. Leave it empty to keep the usual How to Play page.</p>
        <textarea id="pz_howToText" rows="8" style="width:100%" placeholder="Leave empty for the usual How to Play page"></textarea>
        <div style="display:flex;gap:8px;margin-top:8px"><button type="button" class="pz-btn pz-ghost" id="pz_howToSudoku">Use our Sudoku How to Play</button><button type="button" class="pz-btn pz-link" id="pz_howToClear">Clear</button></div>`;
      anchor.after(card);
      const ta = card.querySelector("#pz_howToText");
      ta.value = cfg.howToText || "";
      ta.oninput = () => { cfg.howToText = ta.value; L.changed(false); };
      card.querySelector("#pz_howToSudoku").onclick = () => { ta.value = SUDOKU_DEFAULT; cfg.howToText = ta.value; L.changed(false); };
      card.querySelector("#pz_howToClear").onclick = () => { ta.value = ""; cfg.howToText = ""; L.changed(false); };
      const iv = setInterval(() => { if (!document.body.contains(card)) return clearInterval(iv); const v = L.cfg.howToText || ""; if (document.activeElement !== ta && ta.value !== v) ta.value = v; }, 1500);
    }
  };
  NS.layoutExtras = { SUDOKU_DEFAULT, parseBlocks };
})(typeof window !== "undefined" ? window : globalThis);
