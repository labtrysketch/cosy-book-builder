/* Cosy Puzzle Creator — Kakuro (number crossword). Every puzzle is checked by a counting solver:
   if more than one solution exists, a few starter digits are added until exactly one is left. */
(function (root) {
  const NS = (root.CBBP = root.CBBP || {});
  const SIZE_BY = { easy: 8, medium: 10, hard: 12, expert: 13 };
  const SIZES = { small: 8, medium: 10, large: 12, xl: 14 };
  const MAXRUN = { easy: 5, medium: 6, hard: 8, expert: 9 };
  const pc = (m) => { let c = 0; while (m) { m &= m - 1; c++; } return c; };

  // COMB[len][sum] = list of digit masks (bit d-1) with `len` distinct digits summing to `sum`
  const COMB = (() => {
    const t = {};
    for (let m = 1; m < 512; m++) { let s = 0; for (let d = 0; d < 9; d++) if (m & (1 << d)) s += d + 1; const l = pc(m); ((t[l] = t[l] || {})[s] = t[l][s] || []).push(m); }
    return t;
  })();

  function runsOf(n, white) {                                  // maximal horizontal & vertical white runs of length >= 2
    const runs = [];
    for (let r = 0; r < n; r++) { let c = 0; while (c < n) { if (!white[r * n + c]) { c++; continue; } let e = c; while (e + 1 < n && white[r * n + e + 1]) e++; if (e > c) { const cells = []; for (let k = c; k <= e; k++) cells.push(r * n + k); runs.push({ dir: "A", cells, r, c: c - 1 }); } c = e + 1; } }
    for (let c = 0; c < n; c++) { let r = 0; while (r < n) { if (!white[r * n + c]) { r++; continue; } let e = r; while (e + 1 < n && white[(e + 1) * n + c]) e++; if (e > r) { const cells = []; for (let k = r; k <= e; k++) cells.push(k * n + c); runs.push({ dir: "D", cells, r: r - 1, c }); } r = e + 1; } }
    return runs;
  }

  function makePattern(n, maxRun, rng) {
    const white = new Uint8Array(n * n);
    for (let r = 1; r < n; r++) for (let c = 1; c < n; c++) white[r * n + c] = 1;
    const W = (r, c) => r >= 0 && c >= 0 && r < n && c < n && white[r * n + c] === 1;
    const hLen = (r, c) => { let a = c, b = c; while (W(r, a - 1)) a--; while (W(r, b + 1)) b++; return b - a + 1; };
    const vLen = (r, c) => { let a = r, b = r; while (W(a - 1, c)) a--; while (W(b + 1, c)) b++; return b - a + 1; };
    const localOk = (cells) => {                                   // every white cell near the change must sit in a run of 2+ both ways
      for (const [r, c] of cells) for (const [dr, dc] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]]) {
        const rr = r + dr, cc = c + dc;
        if (W(rr, cc) && (hLen(rr, cc) < 2 || vLen(rr, cc) < 2)) return false;
      }
      return true;
    };
    const target = Math.round((n - 1) * (n - 1) * (0.2 + rng.next() * 0.1));
    let blocks = 0;
    const order = rng.shuffled(Array.from({ length: (n - 1) * (n - 1) }, (_, i) => [1 + Math.floor(i / (n - 1)), 1 + (i % (n - 1))]));
    for (const [r, c] of order) {
      if (blocks >= target) break;
      if (!white[r * n + c]) continue;
      const mr = n - r, mc = n - c, same = mr === r && mc === c;
      white[r * n + c] = 0; if (!same) white[mr * n + mc] = 0;
      if (localOk([[r, c], [mr, mc]])) blocks += same ? 1 : 2;
      else { white[r * n + c] = 1; if (!same) white[mr * n + mc] = 1; }
    }
    // split overlong runs with a block if that keeps every run valid
    for (let pass = 0; pass < 40; pass++) {
      let long = null;
      for (const run of runsOf(n, white)) if (run.cells.length > maxRun) { long = run; break; }
      if (!long) break;
      let done = false;
      const idxs = []; for (let i = 2; i < long.cells.length - 2; i++) idxs.push(i);
      for (const k of rng.shuffled(idxs)) {
        const cell = long.cells[k], r = Math.floor(cell / n), c = cell % n;
        white[cell] = 0;
        if (localOk([[r, c]])) { done = true; break; }
        white[cell] = 1;
      }
      if (!done) return null;
    }
    // everything must be one connected region
    const seen = new Uint8Array(n * n); let first = -1, total = 0;
    for (let i = 0; i < n * n; i++) if (white[i]) { total++; if (first < 0) first = i; }
    if (first < 0) return null;
    const st = [first]; seen[first] = 1; let reach = 0;
    while (st.length) { const x = st.pop(); reach++; const r = Math.floor(x / n), c = x % n; for (const [rr, cc] of [[r + 1, c], [r - 1, c], [r, c + 1], [r, c - 1]]) if (W(rr, cc) && !seen[rr * n + cc]) { seen[rr * n + cc] = 1; st.push(rr * n + cc); } }
    if (reach !== total || total < (n - 1) * (n - 1) * 0.55) return null;
    return white;
  }

  function fill(n, white, runs, rng) {
    const cells = []; for (let i = 0; i < n * n; i++) if (white[i]) cells.push(i);
    const cellRuns = {}; runs.forEach((r, k) => r.cells.forEach((c) => (cellRuns[c] = cellRuns[c] || []).push(k)));
    const used = runs.map(() => 0), val = new Int8Array(n * n);
    let nodes = 0;
    function rec(i) {
      if (i === cells.length) return true;
      if (++nodes > 20000) return false;
      const c = cells[i], rs = cellRuns[c];
      for (const d of rng.shuffled([1, 2, 3, 4, 5, 6, 7, 8, 9])) {
        const b = 1 << (d - 1);
        if (rs.some((k) => used[k] & b)) continue;
        rs.forEach((k) => (used[k] |= b)); val[c] = d;
        if (rec(i + 1)) return true;
        rs.forEach((k) => (used[k] &= ~b)); val[c] = 0;
      }
      return false;
    }
    return rec(0) ? val : null;
  }

  /* count solutions (up to limit) given run sums and fixed digits */
  function solve(n, white, runs, sums, givens, limit) {
    const cells = []; for (let i = 0; i < n * n; i++) if (white[i]) cells.push(i);
    const cellRuns = {}; runs.forEach((r, k) => r.cells.forEach((c) => (cellRuns[c] = cellRuns[c] || []).push(k)));
    const val = new Int8Array(n * n), used = runs.map(() => 0), rem = sums.slice();
    const out = []; let nodes = 0;
    function place(c, d) { const b = 1 << (d - 1); for (const k of cellRuns[c]) { used[k] |= b; rem[k] -= d; } val[c] = d; }
    function unplace(c, d) { const b = 1 << (d - 1); for (const k of cellRuns[c]) { used[k] &= ~b; rem[k] += d; } val[c] = 0; }
    const cache = new Map();
    function allowed(k) {                                     // digits still possible in run k
      const left = runs[k].cells.reduce((a, c) => a + (val[c] ? 0 : 1), 0);
      if (!left) return 0;
      const key = (left << 24) | (rem[k] << 12) | used[k];
      let a = cache.get(key); if (a !== undefined) return a;
      a = 0; const list = (COMB[left] || {})[rem[k]] || [];
      for (const m of list) if ((m & used[k]) === 0) a |= m;
      cache.set(key, a); return a;
    }
    for (const [c, d] of Object.entries(givens)) place(+c, d);
    function rec() {
      if (out.length >= limit || nodes > 300000) return;
      nodes++;
      let best = -1, bm = 0, bc = 99;
      for (const c of cells) {
        if (val[c]) continue;
        let m = 511; for (const k of cellRuns[c]) m &= allowed(k) & ~used[k];
        const k2 = pc(m); if (k2 < bc) { bc = k2; best = c; bm = m; if (k2 <= 1) break; }
      }
      if (best < 0) { out.push(Int8Array.from(val)); return; }
      if (bc === 0) return;
      for (let d = 1; d <= 9; d++) if (bm & (1 << (d - 1))) { place(best, d); rec(); unplace(best, d); if (out.length >= limit) return; }
    }
    rec();
    return { sols: out, aborted: nodes > 300000 };
  }

  function generate(params, diff, seed) {
    const rng = NS.RNG(seed);
    const n = SIZES[params.size] || SIZE_BY[diff];
    const maxRun = MAXRUN[diff];
    let best = null;
    const maxGiven = { easy: 99, medium: 0.1, hard: 0.1, expert: 0.1 }[diff];
    for (let attempt = 0; attempt < 60; attempt++) {
      const r = rng.fork("k" + attempt);
      const white = makePattern(n, maxRun, r); if (!white) continue;
      const runs = runsOf(n, white);
      const sol = fill(n, white, runs, r); if (!sol) continue;
      const sums = runs.map((run) => run.cells.reduce((s, c) => s + sol[c], 0));
      const givens = {};
      const whiteCount = white.reduce((a, b) => a + b, 0);
      let ok = false;
      for (let g = 0; g < 90; g++) {
        const res = solve(n, white, runs, sums, givens, 2);
        if (res.aborted) break;
        if (res.sols.length === 1) { ok = true; break; }
        const other = res.sols.find((s) => !white.every((w, i) => !w || s[i] === sol[i])) || res.sols[1];
        const diffCells = []; for (let i = 0; i < n * n; i++) if (white[i] && other && other[i] !== sol[i] && !givens[i]) diffCells.push(i);
        if (!diffCells.length) break;
        const c = r.pick(diffCells); givens[c] = sol[c];
        if (Object.keys(givens).length > whiteCount * 0.4) break;
      }
      if (!ok) continue;
      const frac = Object.keys(givens).length / whiteCount;
      const cand = { white, runs, sums, sol, givens, frac, whiteCount };
      if (!best || frac < best.frac) best = cand;
      if (frac <= maxGiven) break;
    }
    if (!best) throw new Error("Could not build a Kakuro grid - try a different size.");
    const { white, runs, sums, sol, givens, whiteCount } = best;
    if (diff === "easy") {                                       // friendly starter digits
      const want = Math.round(whiteCount * 0.1), have = Object.keys(givens).length;
      const free = []; for (let i = 0; i < n * n; i++) if (white[i] && !givens[i]) free.push(i);
      rng.shuffle(free); for (let k = 0; k < want - have && k < free.length; k++) givens[free[k]] = sol[free[k]];
    }
    const across = new Int16Array(n * n), down = new Int16Array(n * n);
    runs.forEach((run, k) => { const c = run.r * n + run.c; if (run.dir === "A") across[c] = sums[k]; else down[c] = sums[k]; });
    return {
      type: "kakuro", seed, params, diff, n, white: Array.from(white), sol: Array.from(sol), across: Array.from(across), down: Array.from(down),
      givens, runs: runs.map((r, k) => ({ dir: r.dir, cells: r.cells, sum: sums[k] })), title: "Kakuro", givenCount: Object.keys(givens).length
    };
  }

  function verify(p) {
    const n = p.n, white = Uint8Array.from(p.white);
    const runs = p.runs.map((r) => ({ cells: r.cells })), sums = p.runs.map((r) => r.sum);
    const solOk = p.runs.every((r) => { const ds = r.cells.map((c) => p.sol[c]); return new Set(ds).size === ds.length && ds.every((d) => d >= 1 && d <= 9) && ds.reduce((a, b) => a + b, 0) === r.sum; });
    const res = solve(n, white, runs, sums, p.givens, 2);
    const unique = res.sols.length === 1 && !res.aborted;
    const same = unique && p.white.every((w, i) => !w || res.sols[0][i] === p.sol[i]);
    return { ok: solOk && unique && same, msg: solOk && unique && same ? "unique solution, sums check out" : `sums:${solOk} unique:${unique} same:${same}` };
  }

  function draw(P, p, box, o = {}) {
    const pal = o.pal, n = p.n, side = Math.min(box.w, box.h), cell = side / n;
    const gx = box.x + (box.w - side) / 2, gy = box.y + (box.h - side) / 2;
    const thin = Math.max(0.4, Math.min(1.1, cell * 72 * 0.04));
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const i = r * n + c, x = gx + c * cell, y = gy + r * cell;
      if (p.white[i]) {
        P.rect(x, y, cell, cell, { fill: pal.paper, stroke: pal.grid, lw: thin * 1.3 });
        const g = p.givens[i];
        if (g) P.text(String(g), x + cell / 2, y + cell / 2, { size: cell * 72 * 0.52, bold: true, align: "center", base: "mid", font: "body", color: o.solution ? pal.ink : pal.accent });
        else if (o.solution) P.text(String(p.sol[i]), x + cell / 2, y + cell / 2, { size: cell * 72 * 0.52, bold: true, align: "center", base: "mid", font: "body", color: pal.solved });
      } else {
        const hasA = p.across[i] > 0, hasD = p.down[i] > 0;
        P.rect(x, y, cell, cell, { fill: pal.soft, stroke: pal.grid, lw: thin * 1.3 });
        if (hasA || hasD) P.line(x, y, x + cell, y + cell, { lw: thin, color: pal.grid });
        const fs = cell * 72 * 0.33;
        if (hasA) P.text(String(p.across[i]), x + cell * 0.93, y + cell * 0.1, { size: fs, bold: true, align: "right", base: "top", font: "body", color: pal.ink });
        if (hasD) P.text(String(p.down[i]), x + cell * 0.07, y + cell * 0.93, { size: fs, bold: true, align: "left", font: "body", color: pal.ink });
      }
    }
    P.rect(gx, gy, side, side, { stroke: pal.grid, lw: thin * 2.6 });
  }

  NS.types.kakuro = {
    id: "kakuro", label: "Kakuro", icon: "➕", cosyName: "Kakuro",
    blurb: "Number crosswords: fill digits so each run adds up to its clue. One solution each.",
    fields: [
      { key: "size", label: "Grid size", type: "select", default: "", options: [["", "Auto (grows with difficulty)"], ["small", "Small (8 × 8)"], ["medium", "Medium (10 × 10)"], ["large", "Large (12 × 12)"], ["xl", "Extra large (14 × 14)"]] },
      { key: "largePrint", label: "Large print", type: "check", default: false }
    ],
    difficulties: ["easy", "medium", "hard", "expert"],
    recommended() { return { perPage: 1, solPerPage: 6 }; },
    generate, verify,
    describe(p) { return `${p.n}x${p.n}, ${p.runs.length} sums, ${p.givenCount} starter digits`; },
    minPt(params, box) { const n = SIZES[params.size] || 10; return (Math.min(box.w, box.h) / n) * 72 * 0.5; },
    howTo() {
      return ["Fill each white square with a digit from 1 to 9. The digits in a run (across or down) must add up to the number in the clue square before it.",
              "A digit can't repeat within the same run. In a clue square, the top-right number is for the run going across, and the bottom-left number is for the run going down.",
              "Digits already printed in the grid are there to help you get started."];
    },
    draw
  };
})(typeof window !== "undefined" ? window : globalThis);
