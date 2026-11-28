/* Cosy Puzzle Creator — Sudoku engine: generator, solver, technique grader, uniqueness check.
   Sizes: 4x4 (2x2 boxes), 6x6 (2x3 boxes), 9x9 (3x3), 16x16 (4x4).
   Digits are 0..n-1 inside the engine; shown as 1..n (16x16 shows 1-9 then A-G). */
(function (root) {
  const NS = (root.CBBP = root.CBBP || {});
  const BOX = { 4: [2, 2], 6: [2, 3], 9: [3, 3], 16: [4, 4] };
  const DIFFS = ["easy", "medium", "hard", "expert"];
  const pc = (m) => { let c = 0; while (m) { m &= m - 1; c++; } return c; };
  const ctz = (m) => 31 - Math.clz32(m & -m);

  /* ---------- geometry ---------- */
  const geoCache = {};
  function geometry(n) {
    if (geoCache[n]) return geoCache[n];
    const [br, bc] = BOX[n];
    const N = n * n;
    const units = [];
    for (let r = 0; r < n; r++) { const u = []; for (let c = 0; c < n; c++) u.push(r * n + c); units.push(u); }
    for (let c = 0; c < n; c++) { const u = []; for (let r = 0; r < n; r++) u.push(r * n + c); units.push(u); }
    const across = n / bc;
    const boxOf = new Int16Array(N);
    for (let b = 0; b < n; b++) {
      const by = Math.floor(b / across), bx = b % across, u = [];
      for (let r = by * br; r < (by + 1) * br; r++) for (let c = bx * bc; c < (bx + 1) * bc; c++) { u.push(r * n + c); boxOf[r * n + c] = b; }
      units.push(u);
    }
    const unitsOf = [], peers = [];
    const peerMask = new Uint8Array(N * N);
    for (let c = 0; c < N; c++) {
      const r = Math.floor(c / n), col = c % n;
      unitsOf.push([r, n + col, 2 * n + boxOf[c]]);
      const set = new Set();
      for (const u of unitsOf[c]) for (const x of units[u]) if (x !== c) set.add(x);
      peers.push(Array.from(set));
      for (const x of set) peerMask[c * N + x] = 1;
    }
    return (geoCache[n] = { n, N, br, bc, units, unitsOf, peers, peerMask, boxOf, full: (1 << n) - 1 });
  }

  /* ---------- fast propagating solver (counts solutions) ---------- */
  function elim(geo, cand, c, d) {
    const b = 1 << d;
    if (!(cand[c] & b)) return true;
    cand[c] &= ~b;
    const m = cand[c];
    if (m === 0) return false;
    if ((m & (m - 1)) === 0) {
      const dd = ctz(m), ps = geo.peers[c];
      for (let i = 0; i < ps.length; i++) if (!elim(geo, cand, ps[i], dd)) return false;
    }
    const uo = geo.unitsOf[c];
    for (let k = 0; k < 3; k++) {
      const u = geo.units[uo[k]];
      let places = 0, last = -1;
      for (let i = 0; i < u.length; i++) if (cand[u[i]] & b) { places++; last = u[i]; }
      if (places === 0) return false;
      if (places === 1 && (cand[last] & (cand[last] - 1)) !== 0) { if (!assign(geo, cand, last, d)) return false; }
    }
    return true;
  }
  function assign(geo, cand, c, d) {
    let m = cand[c] & ~(1 << d);
    if (!(cand[c] & (1 << d))) return false;
    while (m) { const dd = ctz(m); if (!elim(geo, cand, c, dd)) return false; m &= m - 1; }
    return true;
  }
  function initCand(geo, givens) {
    const cand = new Uint16Array(geo.N).fill(geo.full);
    for (let c = 0; c < geo.N; c++) if (givens[c] >= 0 && !assign(geo, cand, c, givens[c])) return null;
    return cand;
  }
  function search(geo, cand, st, rng) {
    let best = -1, bc = 99;
    for (let c = 0; c < geo.N; c++) {
      const k = pc(cand[c]);
      if (k > 1 && k < bc) { bc = k; best = c; if (k === 2) break; }
    }
    if (best < 0) {
      st.n++;
      if (!st.sol) st.sol = Array.from(cand, (m) => ctz(m));
      return st.n >= st.limit;
    }
    if (++st.nodes > st.maxNodes) { st.aborted = true; return true; }
    const ds = [];
    for (let m = cand[best]; m; m &= m - 1) ds.push(ctz(m));
    if (rng) rng.shuffle(ds);
    for (const d of ds) {
      const copy = cand.slice();
      if (assign(geo, copy, best, d) && search(geo, copy, st, rng)) return true;
    }
    return false;
  }
  /* count solutions up to limit; returns {count, solution} */
  function countSolutions(n, givens, limit = 2, maxNodes = 5e6) {
    const geo = geometry(n);
    const cand = initCand(geo, givens);
    if (!cand) return { count: 0, solution: null };
    const st = { n: 0, limit, nodes: 0, maxNodes, sol: null };
    search(geo, cand, st, null);
    return { count: st.n, solution: st.sol, aborted: !!st.aborted };
  }
  function randomSolution(n, rng) {
    const geo = geometry(n);
    for (let tries = 0; tries < 200; tries++) {
      const cand = new Uint16Array(geo.N).fill(geo.full);
      const st = { n: 0, limit: 1, nodes: 0, maxNodes: n === 16 ? 4000 : 20000, sol: null };
      // seed the first box with a random permutation to diversify
      const first = geo.units[2 * n];
      const perm = rng.shuffled(Array.from({ length: n }, (_, i) => i));
      let ok = true;
      for (let i = 0; i < first.length && ok; i++) ok = assign(geo, cand, first[i], perm[i]);
      if (ok) search(geo, cand, st, rng);
      if (st.sol && !st.aborted) return st.sol;
    }
    // fallback: shuffled base pattern (always valid)
    const [br, bc] = BOX[n];
    const rows = [], cols = [];
    for (const b of rng.shuffled(Array.from({ length: n / br }, (_, i) => i))) for (const r of rng.shuffled(Array.from({ length: br }, (_, i) => i))) rows.push(b * br + r);
    for (const b of rng.shuffled(Array.from({ length: n / bc }, (_, i) => i))) for (const c of rng.shuffled(Array.from({ length: bc }, (_, i) => i))) cols.push(b * bc + c);
    const sym = rng.shuffled(Array.from({ length: n }, (_, i) => i));
    const out = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) out.push(sym[(bc * (rows[r] % br) + Math.floor(rows[r] / br) + cols[c]) % n]);
    return out;
  }

  /* ---------- logical grader ---------- */
  const TECH = {
    nakedSingle:   { tier: 1, name: "Naked single" },
    hiddenSingle:  { tier: 1, name: "Hidden single" },
    locked:        { tier: 2, name: "Locked candidates" },
    nakedPair:     { tier: 2, name: "Naked pair" },
    hiddenPair:    { tier: 3, name: "Hidden pair" },
    nakedTriple:   { tier: 3, name: "Naked triple" },
    hiddenTriple:  { tier: 3, name: "Hidden triple" },
    xwing:         { tier: 3, name: "X-Wing" },
    swordfish:     { tier: 4, name: "Swordfish" },
    xywing:        { tier: 4, name: "XY-Wing" }
  };
  const ORDER = ["nakedSingle", "hiddenSingle", "locked", "nakedPair", "hiddenPair", "nakedTriple", "hiddenTriple", "xwing", "xywing", "swordfish"];

  function combos(arr, k, cb) {   // calls cb(subset) for each k-combination; cb returns true to stop
    const pick = [];
    function rec(start) {
      if (pick.length === k) return cb(pick);
      for (let i = start; i < arr.length; i++) { pick.push(arr[i]); if (rec(i + 1)) return true; pick.pop(); }
      return false;
    }
    rec(0);
  }

  function grade(n, givens, maxTier = 4, solution = null) {
    const geo = geometry(n), N = geo.N;
    const cand = new Uint16Array(N).fill(geo.full), done = new Uint8Array(N);
    const stats = {};
    let hardTier = 0, hardKey = null, bad = false;
    function checkSol() {
      if (!solution) return;
      for (let c = 0; c < N; c++) if (!(cand[c] & (1 << solution[c]))) throw new Error("grader removed true digit at cell " + c);
    }
    function place(c, d) {
      cand[c] = 1 << d; done[c] = 1;
      const b = ~(1 << d);
      for (const p of geo.peers[c]) { cand[p] &= b; if (cand[p] === 0) bad = true; }
    }
    function removeFrom(c, mask) { // returns true if something removed
      if (!(cand[c] & mask)) return false;
      cand[c] &= ~mask;
      if (cand[c] === 0) bad = true;
      return true;
    }
    for (let c = 0; c < N; c++) if (givens[c] >= 0) place(c, givens[c]);

    const fn = {
      nakedSingle() {
        for (let c = 0; c < N; c++) if (!done[c] && (cand[c] & (cand[c] - 1)) === 0 && cand[c]) { place(c, ctz(cand[c])); return true; }
        return false;
      },
      hiddenSingle() {
        for (const u of geo.units) {
          for (let d = 0; d < n; d++) {
            const b = 1 << d; let places = 0, last = -1;
            for (let i = 0; i < u.length; i++) if (cand[u[i]] & b) { places++; last = u[i]; if (places > 1) break; }
            if (places === 1 && !done[last]) { place(last, d); return true; }
          }
        }
        return false;
      },
      locked() {
        let any = false;
        for (let b = 0; b < n; b++) {
          const box = geo.units[2 * n + b];
          for (let d = 0; d < n; d++) {
            const bit = 1 << d, cells = box.filter((c) => (cand[c] & bit) && !done[c]);
            if (cells.length < 2) continue;
            const r0 = Math.floor(cells[0] / n), c0 = cells[0] % n;
            if (cells.every((c) => Math.floor(c / n) === r0)) for (const x of geo.units[r0]) if (geo.boxOf[x] !== b && !done[x] && removeFrom(x, bit)) any = true;
            if (cells.every((c) => c % n === c0)) for (const x of geo.units[n + c0]) if (geo.boxOf[x] !== b && !done[x] && removeFrom(x, bit)) any = true;
            if (any) return true;
          }
        }
        for (let ui = 0; ui < 2 * n; ui++) {
          const line = geo.units[ui];
          for (let d = 0; d < n; d++) {
            const bit = 1 << d, cells = line.filter((c) => (cand[c] & bit) && !done[c]);
            if (cells.length < 2) continue;
            const bx = geo.boxOf[cells[0]];
            if (cells.every((c) => geo.boxOf[c] === bx)) {
              for (const x of geo.units[2 * n + bx]) if (!line.includes(x) && !done[x] && removeFrom(x, bit)) any = true;
              if (any) return true;
            }
          }
        }
        return false;
      },
      nakedSubset(k) {
        for (const u of geo.units) {
          const cells = u.filter((c) => !done[c] && pc(cand[c]) >= 2 && pc(cand[c]) <= k);
          if (cells.length < k) continue;
          let found = false;
          combos(cells, k, (sub) => {
            let un = 0; for (const c of sub) un |= cand[c];
            if (pc(un) !== k) return false;
            let ch = false;
            for (const x of u) if (!sub.includes(x) && !done[x] && removeFrom(x, un)) ch = true;
            if (ch) { found = true; return true; }
            return false;
          });
          if (found) return true;
        }
        return false;
      },
      hiddenSubset(k) {
        for (const u of geo.units) {
          const pos = [];
          for (let d = 0; d < n; d++) {
            let m = 0, cnt = 0;
            for (let i = 0; i < u.length; i++) if (cand[u[i]] & (1 << d)) { m |= 1 << i; cnt++; }
            if (cnt >= 2 && cnt <= k) pos.push({ d, m });
          }
          if (pos.length < k) continue;
          let found = false;
          combos(pos, k, (sub) => {
            let un = 0, dm = 0; for (const s of sub) { un |= s.m; dm |= 1 << s.d; }
            if (pc(un) !== k) return false;
            let ch = false;
            for (let i = 0; i < u.length; i++) if (un & (1 << i)) { const c = u[i]; if (!done[c] && removeFrom(c, ~dm & geo.full)) ch = true; }
            if (ch) { found = true; return true; }
            return false;
          });
          if (found) return true;
        }
        return false;
      },
      fish(k) {
        for (let d = 0; d < n; d++) {
          const bit = 1 << d;
          for (let orient = 0; orient < 2; orient++) {
            const lines = [];
            for (let i = 0; i < n; i++) {
              let m = 0, cnt = 0;
              for (let j = 0; j < n; j++) {
                const c = orient === 0 ? i * n + j : j * n + i;
                if (cand[c] & bit) { m |= 1 << j; cnt++; }
              }
              if (cnt >= 2 && cnt <= k) lines.push({ i, m });
            }
            if (lines.length < k) continue;
            let found = false;
            combos(lines, k, (sub) => {
              let un = 0; for (const s of sub) un |= s.m;
              if (pc(un) !== k) return false;
              const rowsSet = new Set(sub.map((s) => s.i));
              let ch = false;
              for (let j = 0; j < n; j++) if (un & (1 << j)) {
                for (let i = 0; i < n; i++) {
                  if (rowsSet.has(i)) continue;
                  const c = orient === 0 ? i * n + j : j * n + i;
                  if (!done[c] && removeFrom(c, bit)) ch = true;
                }
              }
              if (ch) { found = true; return true; }
              return false;
            });
            if (found) return true;
          }
        }
        return false;
      },
      xywing() {
        const bi = [];
        for (let c = 0; c < N; c++) if (!done[c] && pc(cand[c]) === 2) bi.push(c);
        for (const p of bi) {
          const mp = cand[p];
          const pcs = bi.filter((q) => geo.peerMask[p * N + q] && pc(cand[q] & mp) === 1);
          for (let i = 0; i < pcs.length; i++) for (let j = i + 1; j < pcs.length; j++) {
            const q = pcs[i], r = pcs[j];
            const qa = cand[q] & mp, ra = cand[r] & mp;
            if (qa === ra) continue;                       // pincers must use different pivot digits
            const cq = cand[q] & ~mp, cr = cand[r] & ~mp;
            if (cq !== cr || pc(cq) !== 1) continue;
            let ch = false;
            for (let x = 0; x < N; x++) if (x !== p && !done[x] && geo.peerMask[q * N + x] && geo.peerMask[r * N + x] && removeFrom(x, cq)) ch = true;
            if (ch) return true;
          }
        }
        return false;
      }
    };
    const run = {
      nakedSingle: fn.nakedSingle, hiddenSingle: fn.hiddenSingle, locked: fn.locked,
      nakedPair: () => fn.nakedSubset(2), hiddenPair: () => fn.hiddenSubset(2),
      nakedTriple: () => fn.nakedSubset(3), hiddenTriple: () => fn.hiddenSubset(3),
      xwing: () => fn.fish(2), xywing: fn.xywing, swordfish: () => fn.fish(3)
    };
    let steps = 0, stuck = false;
    outer: while (steps++ < 2000) {
      let all = true;
      for (let c = 0; c < N; c++) if (!done[c]) { all = false; break; }
      if (all) break;
      if (bad) { stuck = true; break; }
      for (const key of ORDER) {
        const t = TECH[key];
        if (t.tier > maxTier) { stuck = true; break outer; }
        if (run[key]()) {
          stats[key] = (stats[key] || 0) + 1;
          if (t.tier > hardTier || (t.tier === hardTier && ORDER.indexOf(key) > ORDER.indexOf(hardKey))) { hardTier = t.tier; hardKey = key; }
          checkSol();
          continue outer;
        }
      }
      stuck = true; break;
    }
    const solved = !stuck && !bad;
    return {
      solved, stuck, tier: solved ? Math.max(1, hardTier) : 4, needsGuessing: stuck && maxTier >= 4,
      hardest: solved ? TECH[hardKey || "nakedSingle"].name : "Advanced / trial & error", techniques: stats
    };
  }

  /* ---------- generator ---------- */
  const FLOOR = {
    4:  { easy: 10, medium: 8, hard: 6, expert: 4 },
    6:  { easy: 24, medium: 19, hard: 14, expert: 0 },
    9:  { easy: 36, medium: 0, hard: 0, expert: 0 },
    16: { easy: 0.56, medium: 0.46, hard: 0.38, expert: 0.32 }   // fractions of 256 (carve by uniqueness only, then grade)
  };
  const CAP = { easy: 1, medium: 2, hard: 3, expert: 4 };

  function carve(n, solution, diff, rng, opt) {
    const geo = geometry(n), N = geo.N;
    const givens = solution.slice();
    let clues = N;
    const fl = FLOOR[n][diff];
    const floor = n === 16 ? Math.round(fl * N) : fl + (opt.largePrint && n === 9 && diff === "easy" ? 2 : 0);
    const cap = CAP[diff];
    const order = [];
    const seen = new Set();
    for (const c of rng.shuffled(Array.from({ length: N }, (_, i) => i))) {
      if (seen.has(c)) continue;
      seen.add(c);
      const mate = opt.symmetric ? N - 1 - c : -1;
      if (mate >= 0 && mate !== c) seen.add(mate);
      order.push(mate >= 0 && mate !== c ? [c, mate] : [c]);
    }
    const removed = [];
    for (const grp of order) {
      if (clues - grp.length < floor) continue;
      const saved = grp.map((c) => givens[c]);
      grp.forEach((c) => (givens[c] = -1));
      let ok = countSolutions(n, givens, 2).count === 1;
      if (ok && n < 16) {
        if (n === 9 || n === 6) { const g = grade(n, givens, cap); ok = g.solved || (diff === "expert" && n === 9); }
        // 4x4: uniqueness is enough
      }
      if (ok) { clues -= grp.length; grp.forEach((c) => removed.push(c)); }
      else grp.forEach((c, i) => (givens[c] = saved[i]));
    }
    return { givens, clues, removed };
  }

  function generate(n, diff, seed, opt = {}) {
    if (!BOX[n]) throw new Error("Unsupported sudoku size " + n);
    const rng0 = NS.RNG(seed);
    const maxAttempts = n === 9 ? (diff === "hard" ? 120 : 50) : n === 16 ? 3 : 8;
    let best = null;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const rng = rng0.fork("a" + attempt);
      const solution = randomSolution(n, rng);
      let { givens, clues, removed } = carve(n, solution, diff, rng, opt);
      let g = grade(n, givens, 4, null);
      if (n === 16 && diff === "easy") {          // add clues back until singles-only solves it
        let guard = 0;
        while (!grade(n, givens, 1).solved && guard++ < 120 && removed.length) {
          for (let k = 0; k < 2 && removed.length; k++) { const c = removed.splice(rng.int(removed.length), 1)[0]; givens[c] = solution[c]; clues++; }
        }
        g = grade(n, givens, 4, null);
      }
      if (n === 16 && (diff === "medium" || diff === "hard")) {
        const capT = CAP[diff];
        let guard = 0;
        while (grade(n, givens, capT).solved === false && guard++ < 120 && removed.length) {
          for (let k = 0; k < 2 && removed.length; k++) { const c = removed.splice(rng.int(removed.length), 1)[0]; givens[c] = solution[c]; clues++; }
        }
        g = grade(n, givens, 4, null);
      }
      const want = CAP[diff];
      const cand = { n, givens, solution, clues, grade: g, attempt, difficulty: diff };
      const dist = Math.abs(g.tier - want);
      if (!best || dist < best._d) { best = cand; best._d = dist; }
      const small = n < 9;
      if (small || dist === 0 || (n === 16 && attempt >= 1 && g.tier <= want)) break;
    }
    delete best._d;
    best.achieved = DIFFS[best.grade.tier - 1];
    return best;
  }

  function verify(p) {
    const r = countSolutions(p.n, p.givens, 2);
    const unique = r.count === 1;
    const match = unique && r.solution.every((d, i) => d === p.solution[i]);
    const keeps = p.givens.every((g, i) => g < 0 || g === p.solution[i]);
    return { unique, match, keeps, ok: unique && match && keeps };
  }

  NS.sudokuCore = { BOX, DIFFS, TECH, geometry, countSolutions, randomSolution, grade, generate, verify, FLOOR };
})(typeof window !== "undefined" ? window : globalThis);
