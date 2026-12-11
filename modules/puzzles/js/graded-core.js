/* Graded Sudoku engine (from Sudoku Book Maker): human-style logic solver (L1 singles, L2 locked candidates/pairs/triples,
   L3 X-Wing/XY-Wing/Swordfish/XYZ-Wing), uniqueness check, symmetry-insensitive duplicate signature, exact-count book generator.
   Self-contained factory so it can run inside a Web Worker made from its own source (works from file:// too). */
/* Sudoku Book Maker — puzzle engine module.
   Makes puzzles, grades them with a human-style logic solver (never guesses),
   checks uniqueness with an independent backtracking solver, and blocks duplicates
   (including rotations, reflections and relabellings).
   Written as one self-contained factory so it can run inside a Web Worker. */
function sudokuCoreFactory() {
  'use strict';
  // ---------- seeded random ----------
  function hashSeed(s) { let h = 2166136261 >>> 0; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h || 1; }
  function makeRng(seed) { let a = hashSeed(seed); return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function shuffle(a, rnd) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  // ---------- geometry ----------
  const ROW = [], COL = [], BOX = [];
  for (let i = 0; i < 81; i++) { ROW[i] = (i / 9) | 0; COL[i] = i % 9; BOX[i] = ((ROW[i] / 3) | 0) * 3 + ((COL[i] / 3) | 0); }
  const UNITS = []; // 0-8 rows, 9-17 cols, 18-26 boxes
  for (let r = 0; r < 9; r++) { const u = []; for (let c = 0; c < 9; c++) u.push(r * 9 + c); UNITS.push(u); }
  for (let c = 0; c < 9; c++) { const u = []; for (let r = 0; r < 9; r++) u.push(r * 9 + c); UNITS.push(u); }
  for (let b = 0; b < 9; b++) { const u = []; for (let k = 0; k < 9; k++) u.push(((b / 3) | 0) * 27 + (b % 3) * 3 + ((k / 3) | 0) * 9 + (k % 3)); UNITS.push(u); }
  const PEERS = [], ISPEER = [];
  for (let i = 0; i < 81; i++) { const s = new Set(); for (const u of [UNITS[ROW[i]], UNITS[9 + COL[i]], UNITS[18 + BOX[i]]]) for (const j of u) if (j !== i) s.add(j); PEERS[i] = [...s]; const m = new Uint8Array(81); for (const j of s) m[j] = 1; ISPEER[i] = m; }
  const POP = new Uint8Array(512); for (let m = 1; m < 512; m++) POP[m] = POP[m >> 1] + (m & 1);
  const LOWBIT = new Int8Array(512); for (let m = 1; m < 512; m++) { let d = 0; while (!(m & (1 << d))) d++; LOWBIT[m] = d; }
  const ALL = 511;
  function combos(arr, n) { const out = []; const rec = (s, acc) => { if (acc.length === n) { out.push(acc.slice()); return; } for (let i = s; i < arr.length; i++) { acc.push(arr[i]); rec(i + 1, acc); acc.pop(); } }; rec(0, []); return out; }

  // ---------- backtracking: full grids + solution counting ----------
  function solveCount(grid, limit) { // grid: Int8Array(81) 0=empty; returns {count, solution}
    const g = Int8Array.from(grid), rows = new Uint16Array(9), cols = new Uint16Array(9), boxes = new Uint16Array(9);
    for (let i = 0; i < 81; i++) if (g[i]) { const b = 1 << (g[i] - 1); if ((rows[ROW[i]] | cols[COL[i]] | boxes[BOX[i]]) & b) return { count: 0 }; rows[ROW[i]] |= b; cols[COL[i]] |= b; boxes[BOX[i]] |= b; }
    let count = 0, solution = null;
    (function rec() {
      let best = -1, bestM = 0, bestN = 10;
      for (let i = 0; i < 81; i++) if (!g[i]) { const m = ALL & ~(rows[ROW[i]] | cols[COL[i]] | boxes[BOX[i]]); const n = POP[m]; if (n < bestN) { bestN = n; best = i; bestM = m; if (n <= 1) break; } }
      if (best < 0) { count++; if (!solution) solution = Int8Array.from(g); return; }
      let m = bestM;
      while (m && count < limit) { const d = LOWBIT[m]; const b = 1 << d; m &= m - 1; g[best] = d + 1; rows[ROW[best]] |= b; cols[COL[best]] |= b; boxes[BOX[best]] |= b; rec(); rows[ROW[best]] &= ~b; cols[COL[best]] &= ~b; boxes[BOX[best]] &= ~b; g[best] = 0; }
    })();
    return { count, solution };
  }
  function fullGrid(rnd) {
    const g = new Int8Array(81), rows = new Uint16Array(9), cols = new Uint16Array(9), boxes = new Uint16Array(9);
    (function rec(i) {
      if (i === 81) return true;
      const m = ALL & ~(rows[ROW[i]] | cols[COL[i]] | boxes[BOX[i]]);
      const ds = []; for (let d = 0; d < 9; d++) if (m & (1 << d)) ds.push(d); shuffle(ds, rnd);
      for (const d of ds) { const b = 1 << d; g[i] = d + 1; rows[ROW[i]] |= b; cols[COL[i]] |= b; boxes[BOX[i]] |= b; if (rec(i + 1)) return true; rows[ROW[i]] &= ~b; cols[COL[i]] &= ~b; boxes[BOX[i]] &= ~b; g[i] = 0; }
      return false;
    })(0);
    return g;
  }

  // ---------- human-style logic solver ----------
  // level 1 = singles; level 2 = locked candidates, pairs, triples; level 3 = X-Wing, XY-Wing, Swordfish, XYZ-Wing
  const TECH = [
    ['Naked single', 1], ['Hidden single', 1],
    ['Locked candidates', 2], ['Naked pair', 2], ['Hidden pair', 2], ['Naked triple', 2], ['Hidden triple', 2],
    ['X-Wing', 3], ['XY-Wing', 3], ['Swordfish', 3], ['XYZ-Wing', 3]
  ];
  function logicSolve(grid, maxLevel) {
    const v = Int8Array.from(grid), cand = new Uint16Array(81);
    let empty = 0;
    for (let i = 0; i < 81; i++) if (!v[i]) { empty++; let m = ALL; for (const p of PEERS[i]) if (v[p]) m &= ~(1 << (v[p] - 1)); cand[i] = m; }
    for (let i = 0; i < 81; i++) if (v[i]) for (const p of PEERS[i]) if (v[p] === v[i]) return { solved: false, broken: true };
    const used = new Set(); let level = 0, broken = false;
    function place(i, d) { v[i] = d + 1; cand[i] = 0; empty--; const b = ~(1 << d); for (const p of PEERS[i]) if (!v[p]) { cand[p] &= b; if (!cand[p]) broken = true; } }
    function elim(i, mask) { if (cand[i] & mask) { cand[i] &= ~mask; if (!cand[i]) broken = true; return true; } return false; }
    function note(k) { used.add(TECH[k][0]); if (TECH[k][1] > level) level = TECH[k][1]; }
    function nakedSingle() { let n = 0; for (let i = 0; i < 81; i++) if (!v[i] && POP[cand[i]] === 1) { place(i, LOWBIT[cand[i]]); n++; } if (n) note(0); return n > 0; }
    function hiddenSingle() {
      let n = 0;
      for (const u of UNITS) for (let d = 0; d < 9; d++) { const b = 1 << d; let pos = -1, cnt = 0; for (const i of u) if (!v[i] && (cand[i] & b)) { cnt++; pos = i; } if (cnt === 1) { place(pos, d); n++; } }
      if (n) note(1); return n > 0;
    }
    function locked() {
      let prog = false;
      for (let b = 0; b < 9; b++) { const u = UNITS[18 + b]; for (let d = 0; d < 9; d++) { const bit = 1 << d; const cells = u.filter(i => !v[i] && (cand[i] & bit)); if (cells.length < 2) continue;
        const r = ROW[cells[0]], c = COL[cells[0]];
        if (cells.every(i => ROW[i] === r)) for (const i of UNITS[r]) if (BOX[i] !== b && !v[i] && elim(i, bit)) prog = true;
        if (cells.every(i => COL[i] === c)) for (const i of UNITS[9 + c]) if (BOX[i] !== b && !v[i] && elim(i, bit)) prog = true; } }
      for (let k = 0; k < 18; k++) { const u = UNITS[k]; for (let d = 0; d < 9; d++) { const bit = 1 << d; const cells = u.filter(i => !v[i] && (cand[i] & bit)); if (cells.length < 2) continue;
        const bx = BOX[cells[0]]; if (cells.every(i => BOX[i] === bx)) { const inU = new Set(u); for (const i of UNITS[18 + bx]) if (!inU.has(i) && !v[i] && elim(i, bit)) prog = true; } } }
      if (prog) note(2); return prog;
    }
    function nakedSubset(n, k) {
      let prog = false;
      for (const u of UNITS) { const cells = u.filter(i => !v[i] && POP[cand[i]] >= 2 && POP[cand[i]] <= n); if (cells.length < n) continue;
        for (const cb of combos(cells, n)) { let m = 0; for (const i of cb) m |= cand[i]; if (POP[m] !== n) continue; for (const i of u) if (!v[i] && cb.indexOf(i) < 0 && elim(i, m)) prog = true; } }
      if (prog) note(k); return prog;
    }
    function hiddenSubset(n, k) {
      let prog = false;
      for (const u of UNITS) { const digits = []; const where = [];
        for (let d = 0; d < 9; d++) { const bit = 1 << d; const cs = u.filter(i => !v[i] && (cand[i] & bit)); if (cs.length >= 2 && cs.length <= n) { digits.push(d); where[d] = cs; } }
        if (digits.length < n) continue;
        for (const cb of combos(digits, n)) { const s = new Set(); for (const d of cb) for (const i of where[d]) s.add(i); if (s.size !== n) continue; let m = 0; for (const d of cb) m |= 1 << d; for (const i of s) if (elim(i, ALL & ~m)) prog = true; } }
      if (prog) note(k); return prog;
    }
    function fish(n, k) {
      let prog = false;
      for (let d = 0; d < 9; d++) { const bit = 1 << d;
        for (const t of [0, 1]) { // t=0 rows as base, t=1 columns as base
          const base = []; const sets = [];
          for (let a = 0; a < 9; a++) { const u = UNITS[t ? 9 + a : a]; let m = 0; for (let x = 0; x < 9; x++) if (!v[u[x]] && (cand[u[x]] & bit)) m |= 1 << x; if (POP[m] >= 2 && POP[m] <= n) { base.push(a); sets[a] = m; } }
          if (base.length < n) continue;
          for (const cb of combos(base, n)) { let m = 0; for (const a of cb) m |= sets[a]; if (POP[m] !== n) continue;
            for (let x = 0; x < 9; x++) if (m & (1 << x)) { const cover = UNITS[t ? x : 9 + x]; for (let y = 0; y < 9; y++) if (cb.indexOf(y) < 0) { const i = cover[y]; if (!v[i] && elim(i, bit)) prog = true; } } }
        } }
      if (prog) note(k); return prog;
    }
    function xyWing() {
      for (let p = 0; p < 81; p++) { if (v[p] || POP[cand[p]] !== 2) continue; const pm = cand[p];
        const pin = PEERS[p].filter(i => !v[i] && POP[cand[i]] === 2 && POP[cand[i] & pm] === 1);
        for (let a = 0; a < pin.length; a++) for (let b = a + 1; b < pin.length; b++) { const A = pin[a], B = pin[b]; const ca = cand[A], cbm = cand[B];
          if ((ca & pm) === (cbm & pm)) continue; const z = ca & cbm & ~pm; if (POP[z] !== 1) continue; if ((ca | cbm | pm) !== (pm | z)) continue;
          let prog = false; for (let i = 0; i < 81; i++) if (i !== A && i !== B && i !== p && !v[i] && ISPEER[A][i] && ISPEER[B][i] && elim(i, z)) prog = true;
          if (prog) { note(8); return true; } } }
      return false;
    }
    function xyzWing() {
      for (let p = 0; p < 81; p++) { if (v[p] || POP[cand[p]] !== 3) continue; const pm = cand[p];
        const pin = PEERS[p].filter(i => !v[i] && POP[cand[i]] === 2 && (cand[i] & pm) === cand[i]);
        for (let a = 0; a < pin.length; a++) for (let b = a + 1; b < pin.length; b++) { const A = pin[a], B = pin[b]; if (cand[A] === cand[B]) continue; const z = cand[A] & cand[B]; if (POP[z] !== 1) continue;
          let prog = false; for (let i = 0; i < 81; i++) if (i !== A && i !== B && i !== p && !v[i] && ISPEER[A][i] && ISPEER[B][i] && ISPEER[p][i] && elim(i, z)) prog = true;
          if (prog) { note(10); return true; } } }
      return false;
    }
    const steps = [
      [1, nakedSingle], [1, hiddenSingle],
      [2, locked], [2, () => nakedSubset(2, 3)], [2, () => hiddenSubset(2, 4)], [2, () => nakedSubset(3, 5)], [2, () => hiddenSubset(3, 6)],
      [3, () => fish(2, 7)], [3, xyWing], [3, () => fish(3, 9)], [3, xyzWing]
    ];
    let guard = 0;
    while (empty > 0 && !broken && guard++ < 2000) {
      let progressed = false;
      for (const [lv, fn] of steps) { if (lv > maxLevel) break; if (fn()) { progressed = true; break; } }
      if (!progressed) break;
    }
    return { solved: empty === 0 && !broken, broken, level, used: [...used], values: v };
  }

  // ---------- duplicate guard ----------
  // A signature that stays the same under every Sudoku symmetry (rotations, reflections,
  // row/column swaps inside bands, band swaps, transposition and digit relabelling).
  // Equal signatures are required for two puzzles to be "the same", so rejecting any
  // repeat signature guarantees no hidden duplicates.
  function signature(grid) {
    const rc = new Array(9).fill(0), cc = new Array(9).fill(0), bc = new Array(9).fill(0), dig = new Array(10).fill(0);
    let n = 0; for (let i = 0; i < 81; i++) if (grid[i]) { n++; rc[ROW[i]]++; cc[COL[i]]++; bc[BOX[i]]++; dig[grid[i]]++; }
    const cells = []; for (let i = 0; i < 81; i++) if (grid[i]) { const a = rc[ROW[i]], b = cc[COL[i]]; cells.push(bc[BOX[i]] * 100 + Math.min(a, b) * 10 + Math.max(a, b)); }
    cells.sort((x, y) => x - y);
    const bands = [0, 1, 2].map(k => rc[3 * k] + rc[3 * k + 1] + rc[3 * k + 2]).sort().join('.'), stacks = [0, 1, 2].map(k => cc[3 * k] + cc[3 * k + 1] + cc[3 * k + 2]).sort().join('.');
    return [n, dig.slice(1).sort((x, y) => x - y).join('.'), [bands, stacks].sort().join('|'), cells.join(',')].join('/');
  }

  // ---------- generators ----------
  function toStr(g) { let s = ''; for (let i = 0; i < 81; i++) s += g[i]; return s; }
  function count(g) { let n = 0; for (let i = 0; i < 81; i++) if (g[i]) n++; return n; }
  function makeEasy(rnd) {
    for (let tries = 0; tries < 50; tries++) {
      const sol = fullGrid(rnd), p = Int8Array.from(sol); const target = 36 + Math.floor(rnd() * 5);
      const order = shuffle([...Array(81).keys()], rnd); let n = 81;
      for (const i of order) { if (n <= target) break; const keep = p[i]; p[i] = 0; if (logicSolve(p, 1).solved) n--; else p[i] = keep; }
      if (n >= 36 && n <= 40) return { sol, p };
    }
    return null;
  }
  function makeGraded(rnd, lvl) { // remove clues while still solvable using techniques up to lvl; keep only if lvl is needed
    const sol = fullGrid(rnd), p = Int8Array.from(sol);
    for (const i of shuffle([...Array(81).keys()], rnd)) { const keep = p[i]; p[i] = 0; if (!logicSolve(p, lvl).solved) p[i] = keep; }
    return { sol, p };
  }
  function grade(p) { // full verdict
    const r = logicSolve(p, 3); if (!r.solved) return { level: 0, used: r.used };
    return { level: r.level, used: r.used };
  }
  const LEVEL_NAME = { 1: 'Easy', 2: 'Medium', 3: 'Hard' };
  function makeOne(level, rnd) {
    if (level === 1) return makeEasy(rnd);
    return makeGraded(rnd, level);
  }
  // Generate a whole book's worth. onProgress({done,total,level,ms})
  function generateBook(opts, onProgress) {
    const counts = [opts.easy | 0, opts.medium | 0, opts.hard | 0];
    const seed = (opts.seed === undefined || opts.seed === null || opts.seed === '') ? String(Date.now()) : String(opts.seed);
    const rnd = makeRng(seed); const t0 = Date.now(); const sigs = new Set(); const out = []; const total = counts[0] + counts[1] + counts[2];
    let attempts = [0, 0, 0], rejectedDup = 0;
    for (let L = 1; L <= 3; L++) {
      let made = 0;
      while (made < counts[L - 1]) {
        attempts[L - 1]++;
        if (attempts[L - 1] > 400 + counts[L - 1] * 400) throw new Error('Could not make enough ' + LEVEL_NAME[L] + ' puzzles');
        const r = makeOne(L, rnd); if (!r) continue;
        const g = grade(r.p); if (g.level !== L) continue;
        if (L === 1) { const n = count(r.p); if (n < 36 || n > 40) continue; }
        const uc = solveCount(r.p, 2); if (uc.count !== 1 || toStr(uc.solution) !== toStr(r.sol)) continue;
        const sg = signature(r.p); if (sigs.has(sg)) { rejectedDup++; continue; } sigs.add(sg);
        made++; out.push({ n: out.length + 1, level: L, levelName: LEVEL_NAME[L], puzzle: toStr(r.p), solution: toStr(r.sol), givens: count(r.p), techniques: g.used });
        if (onProgress) onProgress({ done: out.length, total, level: L, ms: Date.now() - t0 });
      }
    }
    return { seed, puzzles: out, ms: Date.now() - t0, attempts, rejectedDup };
  }
  // Independent checker used by the tests and shown in the app's report.
  function verifyBook(puzzles) {
    const sigs = new Set(), strs = new Set(); const byLevel = { 1: 0, 2: 0, 3: 0 }; const problems = [];
    for (const z of puzzles) {
      const g = Int8Array.from(z.puzzle.split('').map(Number));
      const uc = solveCount(g, 2); if (uc.count !== 1) problems.push('#' + z.n + ' not unique');
      else if (toStr(uc.solution) !== z.solution) problems.push('#' + z.n + ' wrong answer');
      const gr = grade(g); if (gr.level !== z.level) problems.push('#' + z.n + ' graded ' + gr.level + ' not ' + z.level); else byLevel[gr.level]++;
      if (z.level === 1 && (z.givens < 36 || z.givens > 40)) problems.push('#' + z.n + ' easy givens ' + z.givens);
      const s = signature(g); if (sigs.has(s) || strs.has(z.puzzle)) problems.push('#' + z.n + ' duplicate'); sigs.add(s); strs.add(z.puzzle);
    }
    return { ok: problems.length === 0, byLevel, problems };
  }
  return { makeRng, hashSeed, fullGrid, solveCount, logicSolve, grade, signature, generateBook, verifyBook, TECH, LEVEL_NAME };
}
if (typeof module !== 'undefined') module.exports = sudokuCoreFactory;
