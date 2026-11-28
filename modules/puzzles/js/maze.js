/* Cosy Puzzle Creator — Mazes: rectangular and circular. Every maze is a "perfect" maze
   (a spanning tree), which GUARANTEES exactly one route from start to finish. */
(function (root) {
  const NS = (root.CBBP = root.CBBP || {});
  const SIZES = { auto: 0, small: 1, medium: 2, large: 3, xl: 4 };
  const RECT_COLS = [0, 9, 14, 21, 30];     // across the width, for sizes 1..4
  const RING_N = [0, 6, 9, 13, 18];
  const AUTO_SIZE = { easy: 1, medium: 2, hard: 3, expert: 4 };
  const ALGO = { easy: "dfs", medium: "tree", hard: "prim", expert: "kruskal" };

  /* ---- generic spanning-tree builders over an adjacency list ---- */
  function buildTree(adj, rng, algo) {
    const N = adj.length, links = [], seen = new Uint8Array(N);
    const start = rng.int(N);
    if (algo === "kruskal") {
      const edges = [];
      for (let a = 0; a < N; a++) for (const b of adj[a]) if (a < b) edges.push([a, b]);
      rng.shuffle(edges);
      const par = Array.from({ length: N }, (_, i) => i);
      const find = (x) => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
      for (const [a, b] of edges) { const ra = find(a), rb = find(b); if (ra !== rb) { par[ra] = rb; links.push([a, b]); } }
      return links;
    }
    if (algo === "prim") {
      const front = [];
      seen[start] = 1;
      for (const b of adj[start]) front.push([start, b]);
      while (front.length) {
        const i = rng.int(front.length), [a, b] = front[i];
        front[i] = front[front.length - 1]; front.pop();
        if (seen[b]) continue;
        seen[b] = 1; links.push([a, b]);
        for (const c of adj[b]) if (!seen[c]) front.push([b, c]);
      }
      return links;
    }
    // growing tree: dfs = always newest; tree = newest 50% / random 50%
    const stack = [start]; seen[start] = 1;
    const pNew = algo === "dfs" ? 1 : 0.5;
    while (stack.length) {
      const idx = rng.chance(pNew) ? stack.length - 1 : rng.int(stack.length);
      const a = stack[idx];
      const opts = adj[a].filter((b) => !seen[b]);
      if (!opts.length) { stack.splice(idx, 1); continue; }
      const b = rng.pick(opts);
      seen[b] = 1; links.push([a, b]); stack.push(b);
    }
    return links;
  }
  function treeAdj(N, links) { const t = Array.from({ length: N }, () => []); for (const [a, b] of links) { t[a].push(b); t[b].push(a); } return t; }
  function bfs(tadj, s) {
    const dist = new Int32Array(tadj.length).fill(-1), prev = new Int32Array(tadj.length).fill(-1);
    const q = [s]; dist[s] = 0;
    for (let i = 0; i < q.length; i++) for (const b of tadj[q[i]]) if (dist[b] < 0) { dist[b] = dist[q[i]] + 1; prev[b] = q[i]; q.push(b); }
    return { dist, prev };
  }
  function pathTo(prev, g) { const p = []; for (let x = g; x >= 0; x = prev[x]) p.push(x); return p.reverse(); }

  /* ---- rectangular ---- */
  function genRect(params, diff, seed, ctx) {
    const rng = NS.RNG(seed);
    const sz = SIZES[params.size || "auto"] || AUTO_SIZE[diff];
    const aspect = (ctx && ctx.aspect) || 0.8;                 // box w/h
    const cols = Math.max(5, Math.round(RECT_COLS[sz] * (aspect < 0.5 ? 0.8 : 1)));
    const rows = Math.max(5, Math.round(cols / aspect));
    const R = Math.min(rows, Math.round(cols * 2.2)), C = cols;
    const rr = Math.max(5, Math.min(R, 60));
    const N = rr * C, adj = Array.from({ length: N }, () => []);
    for (let r = 0; r < rr; r++) for (let c = 0; c < C; c++) {
      const i = r * C + c;
      if (c + 1 < C) { adj[i].push(i + 1); adj[i + 1].push(i); }
      if (r + 1 < rr) { adj[i].push(i + C); adj[i + C].push(i); }
    }
    const links = buildTree(adj, rng, ALGO[diff]);
    const tadj = treeAdj(N, links);
    const sc = rng.int(C), start = sc;                            // top row
    const { dist, prev } = bfs(tadj, start);
    const bottom = []; for (let c = 0; c < C; c++) bottom.push((rr - 1) * C + c);
    bottom.sort((a, b) => dist[b] - dist[a]);
    const goal = diff === "expert" ? bottom[0] : diff === "hard" ? bottom[rng.int(Math.min(3, bottom.length))] : bottom[rng.int(Math.ceil(bottom.length * (diff === "easy" ? 1 : 0.6)))];
    return { type: "maze", seed, params, diff, shape: "rect", rows: rr, cols: C, links, start, goal, path: pathTo(prev, goal), pathLen: dist[goal] + 1, algo: ALGO[diff] };
  }

  /* ---- circular (theta) ---- */
  function ringCounts(R) {
    const cnt = [1];
    for (let i = 1; i < R; i++) {
      const est = (2 * Math.PI * i) / cnt[i - 1];
      cnt.push(cnt[i - 1] * Math.max(1, Math.round(est)));
    }
    return cnt;
  }
  function genCircle(params, diff, seed) {
    const rng = NS.RNG(seed);
    const sz = SIZES[params.size || "auto"] || AUTO_SIZE[diff];
    const R = RING_N[sz];
    const cnt = ringCounts(R), off = [0];
    for (let i = 1; i <= R; i++) off.push(off[i - 1] + cnt[i - 1]);
    const N = off[R];
    const id = (r, i) => off[r] + (((i % cnt[r]) + cnt[r]) % cnt[r]);
    const adjS = Array.from({ length: N }, () => new Set());
    const add = (a, b) => { if (a !== b) { adjS[a].add(b); adjS[b].add(a); } };
    for (let r = 1; r < R; r++) for (let i = 0; i < cnt[r]; i++) {
      add(id(r, i), id(r, i + 1));
      add(id(r, i), id(r - 1, Math.floor((i * cnt[r - 1]) / cnt[r])));
    }
    const adj = adjS.map((s) => Array.from(s));
    const links = buildTree(adj, rng, ALGO[diff]);
    const tadj = treeAdj(N, links);
    const goal = 0;                                              // centre
    const { dist, prev } = bfs(tadj, goal);
    const outer = []; for (let i = 0; i < cnt[R - 1]; i++) outer.push(id(R - 1, i));
    outer.sort((a, b) => dist[b] - dist[a]);
    const start = diff === "expert" ? outer[0] : diff === "hard" ? outer[rng.int(Math.min(4, outer.length))] : outer[rng.int(outer.length)];
    return { type: "maze", seed, params, diff, shape: "circle", rings: R, counts: cnt, offsets: off, links, start, goal, path: pathTo(prev, start).reverse(), pathLen: dist[start] + 1, algo: ALGO[diff] };
  }

  function generate(params, diff, seed, ctx) {
    return (params.shape === "circle" ? genCircle : genRect)(params, diff, seed, ctx);
  }

  function verify(p) {
    const N = p.shape === "rect" ? p.rows * p.cols : p.offsets[p.rings];
    const treeOk = p.links.length === N - 1;
    const tadj = treeAdj(N, p.links);
    const { dist } = bfs(tadj, p.start);
    const connected = Array.from(dist).every((d) => d >= 0);
    const pathOk = p.path[0] === p.start && p.path[p.path.length - 1] === p.goal && p.path.every((x, i) => i === 0 || tadj[p.path[i - 1]].includes(x));
    // number of simple paths start->goal in a tree is exactly 1 when it is connected and has N-1 edges
    return { ok: treeOk && connected && pathOk, msg: treeOk && connected && pathOk ? "perfect maze - exactly one route" : `tree:${treeOk} connected:${connected} path:${pathOk}` };
  }

  /* ---- drawing ---- */
  function drawRect(P, p, box, o) {
    const pal = o.pal, mini = !!o.mini;
    const padTop = mini ? 0 : 0.28, padBot = mini ? 0 : 0.28;
    const avail = { x: box.x, y: box.y + padTop, w: box.w, h: box.h - padTop - padBot };
    const cell = Math.min(avail.w / p.cols, avail.h / p.rows);
    const W = cell * p.cols, H = cell * p.rows;
    const gx = avail.x + (avail.w - W) / 2, gy = avail.y + (avail.h - H) / 2;
    const lw = Math.max(0.7, Math.min(2.6, cell * 72 * 0.12));
    const open = new Set();
    for (const [a, b] of p.links) { open.add(a < b ? a + "-" + b : b + "-" + a); }
    const isOpen = (a, b) => open.has(a < b ? a + "-" + b : b + "-" + a);
    const C = p.cols, Rr = p.rows;
    const sc = p.start % C, gc = p.goal % C;
    if (o.solution) {
      const pts = p.path.map((i) => [gx + ((i % C) + 0.5) * cell, gy + (Math.floor(i / C) + 0.5) * cell]);
      pts.unshift([pts[0][0], gy - cell * 0.5]); pts.push([pts[pts.length - 1][0], gy + H + cell * 0.5]);
      P.poly(pts, { stroke: pal.accent2 === pal.ink ? pal.accent : pal.accent, lw: Math.max(1.2, cell * 72 * 0.28), cap: "round", join: "round" });
    }
    // horizontal wall runs
    for (let r = 0; r <= Rr; r++) {
      let c = 0;
      while (c < C) {
        let wall = r === 0 ? c !== sc : r === Rr ? c !== gc : !isOpen((r - 1) * C + c, r * C + c);
        if (!wall) { c++; continue; }
        let e = c;
        while (e + 1 < C && (r === 0 ? e + 1 !== sc : r === Rr ? e + 1 !== gc : !isOpen((r - 1) * C + e + 1, r * C + e + 1))) e++;
        P.line(gx + c * cell, gy + r * cell, gx + (e + 1) * cell, gy + r * cell, { lw, color: pal.grid, cap: "round" });
        c = e + 1;
      }
    }
    for (let c = 0; c <= C; c++) {
      let r = 0;
      while (r < Rr) {
        const wall = (rr) => (c === 0 || c === C ? true : !isOpen(rr * C + c - 1, rr * C + c));
        if (!wall(r)) { r++; continue; }
        let e = r;
        while (e + 1 < Rr && wall(e + 1)) e++;
        P.line(gx + c * cell, gy + r * cell, gx + c * cell, gy + (e + 1) * cell, { lw, color: pal.grid, cap: "round" });
        r = e + 1;
      }
    }
    if (!mini) {
      const fs = Math.max(8, Math.min(14, cell * 72 * 0.9));
      P.text("START", gx + (sc + 0.5) * cell, gy - 0.07, { size: fs, bold: true, align: "center", font: "head", color: pal.accent });
      P.text("FINISH", gx + (gc + 0.5) * cell, gy + H + 0.07 + (fs * 0.7) / 72, { size: fs, bold: true, align: "center", font: "head", color: pal.accent });
    }
  }

  function drawCircle(P, p, box, o) {
    const pal = o.pal, mini = !!o.mini;
    const R = p.rings, pad = mini ? 0.04 : 0.25;
    const rad = Math.min(box.w, box.h) / 2 - pad;
    const cx = box.x + box.w / 2, cy = box.y + box.h / 2, h = rad / R;
    const lw = Math.max(0.7, Math.min(2.6, h * 72 * 0.12));
    const open = new Set();
    for (const [a, b] of p.links) open.add(a < b ? a + "-" + b : b + "-" + a);
    const isOpen = (a, b) => open.has(a < b ? a + "-" + b : b + "-" + a);
    const cnt = p.counts, off = p.offsets;
    const id = (r, i) => off[r] + (((i % cnt[r]) + cnt[r]) % cnt[r]);
    const TAU = Math.PI * 2, A0 = -Math.PI / 2;           // angle 0 at top
    const ang = (r, i) => A0 + (i / cnt[r]) * TAU;
    const startRing = R - 1, startIdx = p.start - off[startRing];
    const pt = (r, a) => [cx + Math.cos(a) * r * h, cy + Math.sin(a) * r * h];
    const centerOf = (cell) => {
      let r = 0; while (r + 1 < off.length && cell >= off[r + 1]) r++;
      const i = cell - off[r];
      if (r === 0) return [cx, cy];
      return pt(r + 0.5, ang(r, i + 0.5));
    };
    if (o.solution) {
      const ordered = p.path[0] === p.start ? p.path : p.path.slice().reverse();
      const pts = [];
      const ringOf = (cell) => { let r = 0; while (r + 1 < off.length && cell >= off[r + 1]) r++; return r; };
      let a0 = A0 + ((startIdx + 0.5) / cnt[startRing]) * TAU;
      pts.push(pt(R + 0.35, a0));
      for (let k = 0; k < ordered.length; k++) {
        const c = ordered[k], r = ringOf(c);
        if (r === 0) { pts.push([cx, cy]); continue; }
        const i = c - off[r], a = ang(r, i + 0.5);
        if (k > 0) {
          const pr = ringOf(ordered[k - 1]);
          if (pr === r) {                                       // move along the ring: follow the arc
            const pa = ang(r, ordered[k - 1] - off[r] + 0.5);
            let d = a - pa; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;
            for (const q of NS.arcPoints(cx, cy, (r + 0.5) * h, pa, pa + d, Math.max(2, Math.ceil(Math.abs(d) / 0.12))).slice(1)) pts.push(q);
            continue;
          }
        }
        pts.push(pt(r + 0.5, a));
      }
      P.poly(pts, { stroke: pal.accent, lw: Math.max(1.2, h * 72 * 0.3), cap: "round", join: "round" });
    }
    // walls
    for (let r = 1; r < R; r++) for (let i = 0; i < cnt[r]; i++) {
      const c = id(r, i), inner = id(r - 1, Math.floor((i * cnt[r - 1]) / cnt[r]));
      if (!isOpen(c, inner)) P.poly(NS.arcPoints(cx, cy, r * h, ang(r, i), ang(r, i + 1)), { stroke: pal.grid, lw, cap: "round", join: "round" });
      if (!isOpen(c, id(r, i + 1))) { const a = ang(r, i + 1); const [x1, y1] = pt(r, a), [x2, y2] = pt(r + 1, a); P.line(x1, y1, x2, y2, { lw, color: pal.grid, cap: "round" }); }
    }
    // ring 0 -> ring 1 arcs are drawn above (r=1 inner edge). outer boundary with the entrance gap
    const aS = ang(startRing, startIdx), aE = ang(startRing, startIdx + 1);
    P.poly(NS.arcPoints(cx, cy, R * h, aE, aS + TAU), { stroke: pal.grid, lw, cap: "round", join: "round" });
    if (!mini) {
      const am = (aS + aE) / 2, [ax, ay] = pt(R + 0.45, am), [bx, by] = pt(R + 0.05, am);
      const nx = -Math.sin(am) * 0.07, ny = Math.cos(am) * 0.07;
      P.poly([[ax + nx, ay + ny], [ax - nx, ay - ny], [bx, by]], { fill: pal.accent, close: true });
      NS.star(P, cx, cy, h * 0.62, { fill: pal.accent2, stroke: pal.accent, lw: 0.6 });
    } else NS.star(P, cx, cy, h * 0.6, { fill: pal.accent2 });
  }

  const type = {
    id: "maze", label: "Maze", icon: "🌀", cosyName: "Maze",
    blurb: "Rectangular or round (circular) mazes. Harder levels get bigger and trickier. Always exactly one route.",
    fields: [
      { key: "shape", label: "Maze shape", type: "select", default: "rect", options: [["rect", "Rectangular"], ["circle", "Circular (start outside, finish in the middle)"]] },
      { key: "size", label: "Maze size", type: "select", default: "auto", options: [["auto", "Auto (bigger as difficulty goes up)"], ["small", "Small"], ["medium", "Medium"], ["large", "Large"], ["xl", "Extra large"]] }
    ],
    difficulties: ["easy", "medium", "hard", "expert"],
    recommended(params) { return { perPage: 1, solPerPage: 6 }; },
    generate, verify,
    describe(p) { return `${p.shape} maze, ${p.shape === "rect" ? p.cols + "x" + p.rows : p.rings + " rings"}, route length ${p.pathLen}`; },
    minPt(params, box) { return 12; },
    howTo(params) {
      return [params.shape === "circle" ? "Start at the arrow on the outside and find your way to the star in the middle." : "Start at the top (START) and find your way to the bottom (FINISH).",
              "Every maze has exactly one route. If you get stuck, backtrack and try another path. Pencils up!",
              "The solution path for every maze is at the back of the book."];
    },
    draw(P, p, box, o = {}) { (p.shape === "circle" ? drawCircle : drawRect)(P, p, box, o); }
  };
  NS.types.maze = type;
})(typeof window !== "undefined" ? window : globalThis);
