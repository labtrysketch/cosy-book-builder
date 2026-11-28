/* Cosy Puzzle Creator — Crossword: auto-layout from a word + clue list, numbered grid, across/down clues. */
(function (root) {
  const NS = (root.CBBP = root.CBBP || {});
  const COUNT_BY = { easy: 8, medium: 11, hard: 14, expert: 18 };
  const LARGE_COUNT = { easy: 6, medium: 8, hard: 10, expert: 12 };
  const G = 41;                                   // working grid (centre-based)

  function parseEntries(text) {
    const out = [], seen = new Set();
    for (const raw of String(text || "").split(/\n+/)) {
      const m = raw.match(/^\s*([A-Za-z][A-Za-z '\-]*?)\s*(?:[:|\t,]|\s-\s|\s=\s)\s*(.+?)\s*$/);
      if (!m) continue;
      const answer = NS.wordLetters(m[1]);
      if (answer.length < 3 || answer.length > 15 || seen.has(answer)) continue;
      seen.add(answer); out.push({ answer, clue: m[2] });
    }
    return out;
  }

  function tryLayout(entries, rng) {
    const grid = Array.from({ length: G }, () => Array(G).fill(""));
    const words = [];
    const at = (r, c) => (r >= 0 && r < G && c >= 0 && c < G ? grid[r][c] : "");
    function fits(a, r, c, dr, dc) {            // returns crossings count or -1
      const L = a.length;
      if (r < 0 || c < 0 || r + dr * (L - 1) >= G || c + dc * (L - 1) >= G) return -1;
      if (at(r - dr, c - dc) || at(r + dr * L, c + dc * L)) return -1;
      let cross = 0;
      for (let i = 0; i < L; i++) {
        const rr = r + dr * i, cc = c + dc * i, g = grid[rr][cc];
        if (g) { if (g !== a[i]) return -1; cross++; }
        else {
          // perpendicular neighbours must be empty (otherwise we'd form accidental words)
          if (dr === 0 ? (at(rr - 1, cc) || at(rr + 1, cc)) : (at(rr, cc - 1) || at(rr, cc + 1))) return -1;
        }
      }
      if (cross === L) return -1;
      return cross;
    }
    function put(e, r, c, dr, dc) {
      for (let i = 0; i < e.answer.length; i++) grid[r + dr * i][c + dc * i] = e.answer[i];
      words.push({ answer: e.answer, clue: e.clue, r, c, dir: dr ? "D" : "A", len: e.answer.length });
    }
    const order = entries.slice();
    rng.shuffle(order);
    order.sort((a, b) => b.answer.length - a.answer.length + (rng.next() - 0.5) * 3);
    const first = order.shift();
    put(first, Math.floor(G / 2), Math.floor((G - first.answer.length) / 2), 0, 1);
    let rest = order, pass = 0;
    while (rest.length && pass < 3) {
      const left = [];
      for (const e of rest) {
        const cands = [];
        for (const w of words) {
          for (let i = 0; i < e.answer.length; i++) for (let j = 0; j < w.len; j++) {
            if (e.answer[i] !== w.answer[j]) continue;
            const dr = w.dir === "A" ? 1 : 0, dc = w.dir === "A" ? 0 : 1;          // new word runs perpendicular
            const r = w.dir === "A" ? w.r - i : w.r + j, c = w.dir === "A" ? w.c + j : w.c - i;
            const x = fits(e.answer, r, c, dr, dc);
            if (x > 0) cands.push({ r, c, dr, dc, x });
          }
        }
        if (!cands.length) { left.push(e); continue; }
        // prefer placements that keep the grid compact and square, with plenty of crossings
        let r0 = G, r1 = -1, c0 = G, c1 = -1;
        for (const w of words) { r0 = Math.min(r0, w.r); c0 = Math.min(c0, w.c); r1 = Math.max(r1, w.dir === "D" ? w.r + w.len - 1 : w.r); c1 = Math.max(c1, w.dir === "A" ? w.c + w.len - 1 : w.c); }
        const area0 = (r1 - r0 + 1) * (c1 - c0 + 1);
        for (const k of cands) {
          const rr0 = Math.min(r0, k.r), cc0 = Math.min(c0, k.c);
          const rr1 = Math.max(r1, k.dr ? k.r + e.answer.length - 1 : k.r), cc1 = Math.max(c1, k.dc ? k.c + e.answer.length - 1 : k.c);
          const h = rr1 - rr0 + 1, w2 = cc1 - cc0 + 1;
          k.s = -(h * w2 - area0) - Math.abs(h - w2) * 1.5 + k.x * 3 + rng.next() * 2.5;
        }
        cands.sort((a, b) => b.s - a.s);
        const p = cands[0];
        put(e, p.r, p.c, p.dr, p.dc);
      }
      if (left.length === rest.length) break;
      rest = left; pass++;
    }
    return { grid, words, dropped: rest };
  }

  function finish(L) {
    let r0 = G, r1 = -1, c0 = G, c1 = -1;
    for (const w of L.words) {
      r0 = Math.min(r0, w.r); c0 = Math.min(c0, w.c);
      r1 = Math.max(r1, w.dir === "D" ? w.r + w.len - 1 : w.r); c1 = Math.max(c1, w.dir === "A" ? w.c + w.len - 1 : w.c);
    }
    const rows = r1 - r0 + 1, cols = c1 - c0 + 1;
    const cells = [];
    for (let r = 0; r < rows; r++) { const row = []; for (let c = 0; c < cols; c++) row.push(L.grid[r0 + r][c0 + c] || ""); cells.push(row); }
    const words = L.words.map((w) => Object.assign({}, w, { r: w.r - r0, c: w.c - c0 }));
    // numbering (reading order)
    let num = 0;
    const startOf = {};
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      if (!cells[r][c]) continue;
      const a = (c === 0 || !cells[r][c - 1]) && c + 1 < cols && cells[r][c + 1];
      const d = (r === 0 || !cells[r - 1][c]) && r + 1 < rows && cells[r + 1][c];
      if (a || d) { num++; startOf[r + "," + c] = num; }
    }
    for (const w of words) w.num = startOf[w.r + "," + w.c];
    const across = words.filter((w) => w.dir === "A").sort((a, b) => a.num - b.num);
    const down = words.filter((w) => w.dir === "D").sort((a, b) => a.num - b.num);
    return { rows, cols, cells, words, across, down, numbers: startOf };
  }

  function generate(params, diff, seed) {
    const rng = NS.RNG(seed);
    const large = !!params.largePrint;
    let pool = parseEntries(params.words), title = (params.title || "").trim() || "Crossword";
    if (pool.length < 5) {
      const ids = params.themes && params.themes.length ? params.themes : NS.cwThemes.map((t) => t.id);
      const t = NS.cwThemeById(ids[(params._index || 0) % ids.length]) || NS.cwThemes[0];
      pool = t.entries; title = t.name;
    }
    const want = Math.min(+params.wordCount || (large ? LARGE_COUNT[diff] : COUNT_BY[diff]), pool.length);
    let best = null;
    for (let a = 0; a < 5; a++) {
      const r = rng.fork("c" + a);
      const chosen = r.shuffled(pool).slice(0, want);
      for (let t = 0; t < 260; t++) {
        const L = tryLayout(chosen, r.fork("t" + t));
        const f = finish(L);
        const cross = f.words.length * 0; let cr = 0;
        for (let rr = 0; rr < f.rows; rr++) for (let c = 0; c < f.cols; c++) if (f.cells[rr][c]) { const h = (c > 0 && f.cells[rr][c - 1]) || (c + 1 < f.cols && f.cells[rr][c + 1]); const v = (rr > 0 && f.cells[rr - 1][c]) || (rr + 1 < f.rows && f.cells[rr + 1][c]); if (h && v) cr++; }
        const area = f.rows * f.cols, ratio = Math.max(f.rows, f.cols) / Math.min(f.rows, f.cols);
        const wide = Math.max(0, f.cols / f.rows - 1.05);
        const score = f.words.length * 1000 + cr * 14 - area * 2.2 - (ratio - 1) * 25 - Math.max(f.rows, f.cols) * 18 - wide * 150 - (f.cols > f.rows * 1.4 ? 400 : 0);
        if (!best || score > best.score) best = { f, score, dropped: L.dropped };
      }
      if (best && best.f.words.length === chosen.length) break;
    }
    const f = best.f;
    return {
      type: "crossword", seed, params, diff, title, rows: f.rows, cols: f.cols, cells: f.cells,
      words: f.words, across: f.across, down: f.down, dropped: best.dropped.map((e) => e.answer)
    };
  }

  function verify(p) {
    // every maximal run of 2+ letters (across or down) must be exactly one listed word, and every word must sit in the grid
    const run = new Map();
    const { cells, rows, cols } = p;
    const found = [];
    for (let r = 0; r < rows; r++) { let c = 0; while (c < cols) { if (!cells[r][c]) { c++; continue; } let e = c; while (e + 1 < cols && cells[r][e + 1]) e++; if (e > c) found.push("A" + r + "," + c + ":" + cells[r].slice(c, e + 1).join("")); c = e + 1; } }
    for (let c = 0; c < cols; c++) { let r = 0; while (r < rows) { if (!cells[r][c]) { r++; continue; } let e = r; while (e + 1 < rows && cells[e + 1][c]) e++; if (e > r) { let s = ""; for (let k = r; k <= e; k++) s += cells[k][c]; found.push("D" + r + "," + c + ":" + s); } r = e + 1; } }
    const listed = p.words.map((w) => w.dir + w.r + "," + w.c + ":" + w.answer).sort();
    const ok = JSON.stringify(found.sort()) === JSON.stringify(listed);
    return { ok, msg: ok ? "grid holds exactly the listed words" : "grid/word mismatch" };
  }

  function draw(P, p, box, o = {}) {
    const pal = o.pal, mini = !!o.mini;
    const big = !!(p.params && p.params.largePrint);
    let fc = big ? 13 : 10.5, cell, clueLayout;
    const colGap = 0.3, colW = (box.w - colGap) / 2;
    const layoutClues = (fc) => {
      const lh = (fc * 1.38) / 72;
      const mk = (list) => list.map((w) => ({ w, lines: NS.wrapText(P, `${w.num}. ${w.clue}`, colW - 0.05, fc, { font: "body" }) }));
      const A = mk(p.across), D = mk(p.down);
      const hA = 0.3 + A.reduce((s, x) => s + x.lines.length * lh + lh * 0.25, 0);
      const hD = 0.3 + D.reduce((s, x) => s + x.lines.length * lh + lh * 0.25, 0);
      return { lh, A, D, h: Math.max(hA, hD) };
    };
    if (mini) { cell = Math.min(box.w / p.cols, box.h / p.rows); }
    else {
      const cap = big ? 0.62 : 0.55, ideal = Math.min(box.w / p.cols, cap, 0.34);
      for (; fc >= 8; fc -= 0.5) {
        clueLayout = layoutClues(fc);
        cell = Math.min(box.w / p.cols, (box.h - clueLayout.h - 0.2) / p.rows);
        if (cell >= ideal) break;
      }
      clueLayout = layoutClues(fc);
      cell = Math.min(box.w / p.cols, (box.h - clueLayout.h - 0.2) / p.rows, cap);
    }
    const W = cell * p.cols, H = cell * p.rows;
    const gx = box.x + (box.w - W) / 2, gy = mini ? box.y + (box.h - H) / 2 : box.y;
    const lw = Math.max(0.5, Math.min(1.2, cell * 72 * 0.05));
    for (let r = 0; r < p.rows; r++) for (let c = 0; c < p.cols; c++) {
      if (!p.cells[r][c]) continue;
      const x = gx + c * cell, y = gy + r * cell;
      P.rect(x, y, cell, cell, { fill: o.solution ? undefined : pal.paper, stroke: pal.grid, lw: lw * 1.4 });
      const num = p.numbers ? p.numbers[r + "," + c] : null;
    }
    // numbers
    const numAt = {}; for (const w of p.words) numAt[w.r + "," + w.c] = w.num;
    for (const k of Object.keys(numAt)) {
      const [r, c] = k.split(",").map(Number);
      P.text(String(numAt[k]), gx + c * cell + cell * 0.08, gy + r * cell + cell * 0.08, { size: Math.max(4.5, cell * 72 * 0.27), base: "top", font: "body", color: pal.accent, bold: true });
    }
    if (o.solution) {
      for (let r = 0; r < p.rows; r++) for (let c = 0; c < p.cols; c++) if (p.cells[r][c])
        P.text(p.cells[r][c], gx + (c + 0.5) * cell, gy + (r + 0.58) * cell, { size: cell * 72 * 0.55, bold: true, align: "center", base: "mid", font: "body", color: pal.solved });
    }
    if (mini) return;
    const L = clueLayout, top = gy + H + 0.22;
    const col = (items, x, title) => {
      P.text(title, x, top, { size: fc + 2, font: "head", color: pal.accent, base: "top" });
      let y = top + 0.3;
      for (const it of items) {
        it.lines.forEach((ln, i) => {
          if (i === 0) {
            const m = ln.match(/^(\d+\.)\s(.*)$/);
            P.text(m[1], x, y + L.lh * 0.8, { size: fc, bold: true, color: pal.ink, font: "body" });
            P.text(m[2], x + P.measure(m[1] + " ", fc, { bold: true, font: "body" }), y + L.lh * 0.8, { size: fc, color: pal.ink, font: "body" });
          } else P.text(ln, x + 0.12, y + L.lh * 0.8, { size: fc, color: pal.ink, font: "body" });
          y += L.lh;
        });
        y += L.lh * 0.25;
      }
    };
    col(L.A, box.x, "Across");
    col(L.D, box.x + colW + colGap, "Down");
  }

  const type = {
    id: "crossword", label: "Crossword", icon: "✏️", cosyName: "Crossword",
    blurb: "Cosy themed clue lists, or paste your own WORD: clue list. The grid is laid out automatically.",
    fields: [
      { key: "themes", label: "Cosy themes (each puzzle uses the next theme)", type: "cwthemes", default: ["cosy-home", "tea-coffee", "baking", "garden", "winter", "autumn"] },
      { key: "words", label: "…or paste your own list, one per line, like  TEAPOT: pours a cup of comfort  (used instead of the themes if you add 5 or more)", type: "textarea", default: "" },
      { key: "title", label: "Title for your own list (optional)", type: "text", default: "" },
      { key: "wordCount", label: "Words per puzzle", type: "select", default: "", options: [["", "Auto (grows with difficulty)"], [6, "6"], [8, "8"], [10, "10"], [12, "12"], [15, "15"], [18, "18"]] },
      { key: "largePrint", label: "Large print (fewer words, bigger type)", type: "check", default: false }
    ],
    difficulties: ["easy", "medium", "hard", "expert"],
    recommended() { return { perPage: 1, solPerPage: 4 }; },
    generate, verify, parseEntries,
    describe(p) { return `${p.rows}x${p.cols}, ${p.words.length} words` + (p.dropped.length ? `, ${p.dropped.length} could not fit` : ""); },
    minPt() { return 10; },
    howTo() {
      return ["Read each clue and write the answer into the grid, one letter per square, across or down.",
              "Numbers in the squares match the clue numbers. Words cross each other, so every answer helps you with the next.",
              "Answers are at the back of the book."];
    },
    draw
  };
  NS.types.crossword = type;
})(typeof window !== "undefined" ? window : globalThis);
