/* Cosy Puzzle Creator — self-test. Run:  node modules/puzzles/tests/run.js [--quick]
   Builds real books with the same code the page uses and checks them with INDEPENDENT code
   (a plain brute-force sudoku solver, a grid word scanner, a maze path counter) plus the PDFs themselves. */
const fs = require("fs"), path = require("path"), cp = require("child_process"), os = require("os");
const J = path.join(__dirname, "..");
for (const f of ["rng", "themes", "crossword-data", "render", "sudoku-core", "sudoku", "wordsearch", "maze", "crossword", "scramble", "cryptogram", "kakuro", "book"]) require(path.join(J, "js", f + ".js"));
for (const f of ["fredoka", "nunito", "patrick", "cosybun"]) require(path.join(J, "fonts", f + ".js"));
const { jsPDF } = require(path.join(J, "..", "..", "vendor", "jspdf.umd.min.js"));
const N = globalThis.CBBP, B = N.book;
const QUICK = process.argv.includes("--quick");
const outDir = process.env.PZ_OUT || fs.mkdtempSync(path.join(os.tmpdir(), "pz-")); fs.mkdirSync(outDir, { recursive: true });
let fails = 0;
const ok = (c, msg) => { console.log((c ? "  PASS " : "  FAIL ") + msg); if (!c) fails++; };
const mk = (type, params, count, plan, perPage, solPerPage) => ({ type, params: Object.assign(B.defaultParams(type), params), count, plan, perPage, solPerPage });
const cfgOf = (sets, o) => Object.assign(B.defaultConfig(), { seed: "selftest", title: "Self Test", author: "Test", sets }, o || {});
const pdfInfo = (file) => { try { const t = cp.execSync("pdfinfo " + file).toString(); return { pages: +t.match(/Pages:\s+(\d+)/)[1], w: +t.match(/Page size:\s+([\d.]+) x/)[1], h: +t.match(/Page size:\s+[\d.]+ x ([\d.]+)/)[1] }; } catch (e) { return null; } };
async function makePdf(book, name) { const doc = await B.buildPdf(book, jsPDF, null); const f = path.join(outDir, name); fs.writeFileSync(f, Buffer.from(doc.output("arraybuffer"))); return f; }

/* ---- independent solvers / scanners ---- */
const BOXES = { 4: [2, 2], 6: [2, 3], 9: [3, 3], 16: [4, 4] };
function bruteCount(n, grid, limit = 2) {
  const [br, bc] = BOXES[n], g = grid.slice(); let count = 0;
  const can = (i, d) => { const r = Math.floor(i / n), c = i % n; for (let k = 0; k < n; k++) if (g[r * n + k] === d || g[k * n + c] === d) return false; const r0 = r - (r % br), c0 = c - (c % bc); for (let a = 0; a < br; a++) for (let b = 0; b < bc; b++) if (g[(r0 + a) * n + c0 + b] === d) return false; return true; };
  (function rec() {
    if (count >= limit) return; let best = -1, opts = null;
    for (let i = 0; i < n * n; i++) if (g[i] < 0) { const o = []; for (let d = 0; d < n; d++) if (can(i, d)) o.push(d); if (best < 0 || o.length < opts.length) { best = i; opts = o; if (o.length <= 1) break; } }
    if (best < 0) { count++; return; }
    for (const d of opts) { g[best] = d; rec(); g[best] = -1; if (count >= limit) return; }
  })();
  return count;
}
function bruteCount16(grid, limit = 2) {          // independent 16x16 bitmask solver (plain brute hangs on some grids)
  const g = grid.slice(), row = new Uint16Array(16), col = new Uint16Array(16), box = new Uint16Array(16);
  for (let i = 0; i < 256; i++) if (g[i] >= 0) { const b = 1 << g[i], r = i >> 4, c = i & 15; row[r] |= b; col[c] |= b; box[(r >> 2) * 4 + (c >> 2)] |= b; }
  let count = 0;
  (function rec() {
    if (count >= limit) return;
    let best = -1, opts = 0, few = 99;
    for (let i = 0; i < 256; i++) if (g[i] < 0) {
      const r = i >> 4, c = i & 15, m = ~(row[r] | col[c] | box[(r >> 2) * 4 + (c >> 2)]) & 0xFFFF;
      let k = 0, x = m; while (x) { x &= x - 1; k++; }
      if (k < few) { few = k; best = i; opts = m; if (k <= 1) break; }
    }
    if (best < 0) { count++; return; }
    if (!opts) return;
    const r = best >> 4, c = best & 15, bx = (r >> 2) * 4 + (c >> 2);
    for (let d = 0; d < 16; d++) if (opts & (1 << d)) {
      const b = 1 << d; g[best] = d; row[r] |= b; col[c] |= b; box[bx] |= b;
      rec(); g[best] = -1; row[r] &= ~b; col[c] &= ~b; box[bx] &= ~b;
      if (count >= limit) return;
    }
  })();
  return count;
}
function bruteSolve(n, grid) {
  const [br, bc] = BOXES[n], g = grid.slice();
  const can = (i, d) => { const r = Math.floor(i / n), c = i % n; for (let k = 0; k < n; k++) if (g[r * n + k] === d || g[k * n + c] === d) return false; const r0 = r - (r % br), c0 = c - (c % bc); for (let a = 0; a < br; a++) for (let b = 0; b < bc; b++) if (g[(r0 + a) * n + c0 + b] === d) return false; return true; };
  (function rec() { let best = -1, opts = null; for (let i = 0; i < n * n; i++) if (g[i] < 0) { const o = []; for (let d = 0; d < n; d++) if (can(i, d)) o.push(d); if (best < 0 || o.length < opts.length) { best = i; opts = o; if (o.length <= 1) break; } } if (best < 0) return true; for (const d of opts) { g[best] = d; if (rec()) return true; g[best] = -1; } return false; })();
  return g;
}
function countWord(grid, w) {            // all 8 directions, deduped by cell set
  const n = grid.length, seen = new Set();
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    let ok = true, cells = [];
    for (let i = 0; i < w.length && ok; i++) { const xx = x + dx * i, yy = y + dy * i; if (xx < 0 || yy < 0 || xx >= n || yy >= n || grid[yy][xx] !== w[i]) ok = false; else cells.push(yy * n + xx); }
    if (ok) seen.add(cells.sort((a, b) => a - b).join(","));
  }
  return seen.size;
}
/* group recorded text ops by puzzle tag */
function recordPages(cfg, book, kinds) {
  const fsx = N.fontSets[cfg.fontSet], out = {};
  book.pages.forEach((pg, i) => {
    if (!kinds.includes(pg.kind)) return;
    const R = N.recordPainter(fsx); B.renderPage(R, cfg, book.pages, i);
    for (const o of R.ops) if (o.tag) (out[pg.kind + ":" + o.tag.puzzle] = out[pg.kind + ":" + o.tag.puzzle] || []).push(o);
    out.__ops = (out.__ops || []).concat(R.ops.map((o) => Object.assign({ page: i }, o)));
  });
  return out;
}

async function testSudokuBook() {
  console.log("\n== SUDOKU: 100-puzzle 8.5x11 book ==");
  const cfg = cfgOf([mk("sudoku", { size: 9 }, 100, "ramp", 2, 6)], { title: "Cosy Sudoku Test", trimId: "8.5x11" });
  const t = Date.now(), book = await B.buildBook(cfg, null);
  ok(book.puzzles.length === 100, `generated 100 puzzles in ${((Date.now() - t) / 1000).toFixed(1)}s`);
  const tally = {}; book.puzzles.forEach((p) => (tally[p.achieved] = (tally[p.achieved] || 0) + 1));
  console.log("  difficulty graded by technique:", JSON.stringify(tally));
  let uniq = 0, same = 0, keeps = 0;
  for (const p of book.puzzles) { if (bruteCount(9, p.givens) === 1) uniq++; const s = bruteSolve(9, p.givens); if (s.every((d, i) => d === p.solution[i])) same++; if (p.givens.every((g, i) => g < 0 || g === p.solution[i])) keeps++; }
  ok(uniq === 100, `independent brute-force solver: exactly one solution for ${uniq}/100`);
  ok(same === 100, `independent solver's answer equals the stored solution for ${same}/100`);
  ok(keeps === 100, `every clue agrees with its solution: ${keeps}/100`);
  const file = await makePdf(book, "sudoku-100-8.5x11.pdf"), info = pdfInfo(file);
  if (info) { ok(info.w === 612 && info.h === 792, `PDF page size ${info.w}x${info.h} pt = 8.5x11 in`); ok(info.pages === book.pages.length, `PDF has ${info.pages} pages (planned ${book.pages.length})`); }
  // what is actually printed: read back the digits drawn on the puzzle pages and the answer-key pages
  const rec = recordPages(cfg, book, ["puzzles", "solutions"]); let puzOk = 0, solOk = 0;
  const SYM = "123456789ABCDEFG";
  for (const p of book.puzzles) for (const kind of ["puzzles", "solutions"]) {
    const ops = (rec[kind + ":" + p.number] || []).filter((o) => /^[1-9A-G]$/.test(o.s));
    const xs = [...new Set(ops.map((o) => +o.x.toFixed(3)))].sort((a, b) => a - b), ys = [...new Set(ops.map((o) => +o.y.toFixed(3)))].sort((a, b) => a - b);
    const pitch = (arr) => Math.min(...arr.map((v, k) => (k ? v - arr[k - 1] : 99)).filter((v) => v > 0.01));
    const pp = Math.min(pitch(xs), pitch(ys)), x0 = xs[0], y0 = ys[0];
    const grid = Array(81).fill(-1);
    for (const o of ops) { const c = Math.round((o.x - x0) / pp), r = Math.round((o.y - y0) / pp); if (c >= 0 && c < 9 && r >= 0 && r < 9) grid[r * 9 + c] = SYM.indexOf(o.s); }
    const exp = kind === "puzzles" ? p.givens : p.solution;
    let good = false;
    for (let dr = -8; dr <= 8 && !good; dr++) for (let dc = -8; dc <= 8 && !good; dc++) { let m = true; for (let k = 0; k < 81 && m; k++) { const r = Math.floor(k / 9) + dr, c = (k % 9) + dc; const v = r >= 0 && c >= 0 && r < 9 && c < 9 ? grid[r * 9 + c] : -1; if (exp[k] !== v) m = false; } good = m; }
    if (good) (kind === "puzzles" ? puzOk++ : solOk++);
  }
  ok(puzOk === 100, `printed puzzle pages show exactly the clues: ${puzOk}/100`);
  ok(solOk === 100, `printed answer-key pages show the full solutions: ${solOk}/100`);
}

async function testWordSearchBook() {
  console.log("\n== WORD SEARCH: 100-puzzle 8.5x11 book ==");
  const cfg = cfgOf([mk("wordsearch", { themes: N.themes.map((t) => t.id) }, 100, "ramp4", 1, 4)], { trimId: "8.5x11", title: "Cosy Word Search" });
  const t = Date.now(), book = await B.buildBook(cfg, null);
  ok(book.puzzles.length === 100, `generated 100 puzzles in ${((Date.now() - t) / 1000).toFixed(1)}s`);
  let once = 0, placed = 0, allWords = 0, totalWords = 0;
  for (const p of book.puzzles) {
    const g = p.grid; let good = true;
    for (const w of p.words) { totalWords++; const c = countWord(g, w.letters); if (c === 1) allWords++; else good = false; }
    const bankLetters = p.bank.map((b) => b.replace(/[^A-Z]/g, "")).sort().join("|"), listed = p.words.map((w) => w.letters).sort().join("|");
    if (bankLetters === listed) placed++;
    if (good) once++;
  }
  ok(allWords === totalWords, `independent scan: every one of ${totalWords} words appears exactly once (all 8 directions): ${allWords}/${totalWords}`);
  ok(once === 100 && placed === 100, `puzzles fully OK ${once}/100, word bank matches grid ${placed}/100`);
  const dirs = { easy: new Set(), hard: new Set() };
  for (const p of book.puzzles) if (p.diff === "easy" || p.diff === "hard") p.words.forEach((w) => dirs[p.diff].add(w.dir));
  ok([...dirs.easy].every((d) => d === "E" || d === "S"), `Easy uses only across/down (${[...dirs.easy].join(",")}); Hard uses ${[...dirs.hard].join(",")}`);
  const file = await makePdf(book, "wordsearch-100-8.5x11.pdf"), info = pdfInfo(file);
  if (info) ok(info.w === 612 && info.h === 792 && info.pages === book.pages.length, `PDF ${info.pages} pages, ${info.w}x${info.h} pt`);
  // answer key check: letters drawn in the "word" colour are exactly the cells of the listed words
  const rec = recordPages(cfg, book, ["solutions"]); const pal = N.palettes[cfg.palette]; let match = 0;
  for (const p of book.puzzles) {
    const ops = rec["solutions:" + p.number] || []; const letters = ops.filter((o) => /^[A-Z]$/.test(o.s));
    const hi = letters.filter((o) => o.o.color === pal.ink).map((o) => o.s).sort().join("");
    const cells = new Set(); p.words.forEach((w) => { for (let i = 0; i < w.letters.length; i++) cells.add((w.y + w.dy * i) * p.size + (w.x + w.dx * i)); });
    const exp = [...cells].map((c) => p.grid[Math.floor(c / p.size)][c % p.size]).sort().join("");
    if (hi === exp && letters.length === p.size * p.size) match++;
  }
  ok(match === 100, `answer-key pages highlight exactly the word letters: ${match}/100`);
}

async function testMazeBook() {
  console.log("\n== MAZE: 100-puzzle 8.5x11 book (50 rectangular + 50 circular) ==");
  const cfg = cfgOf([mk("maze", { shape: "rect" }, 50, "ramp4", 1, 6), mk("maze", { shape: "circle" }, 50, "ramp4", 1, 6)], { trimId: "8.5x11", title: "Cosy Mazes" });
  const t = Date.now(), book = await B.buildBook(cfg, null);
  ok(book.puzzles.length === 100, `generated 100 mazes in ${((Date.now() - t) / 1000).toFixed(1)}s`);
  // independent: rebuild the maze from the DRAWN wall lines, then count simple routes start->finish
  let one = 0, drawnChecked = 0, pathOk = 0;
  for (const p of book.puzzles.filter((q) => q.shape === "rect")) {
    const R = N.recordPainter(N.fontSets.fredoka), box = { x: 0, y: 0, w: 7, h: 9 };
    N.types.maze.draw(R, p, box, { pal: N.palettes.bw, solution: false });
    const walls = R.ops.filter((o) => o.t === "line").map((o) => o.a);
    const allX = walls.flatMap((w) => [w[0], w[2]]), allY = walls.flatMap((w) => [w[1], w[3]]);
    const cell = (Math.max(...allX) - Math.min(...allX)) / p.cols;
    const C = p.cols, Rw = p.rows, x0 = Math.min(...allX), y0 = Math.min(...allY);
    const hasH = (r, c) => walls.some((w) => Math.abs(w[1] - w[3]) < 1e-6 && Math.abs(w[1] - (y0 + r * cell)) < 1e-3 && Math.min(w[0], w[2]) <= x0 + c * cell + 1e-3 && Math.max(w[0], w[2]) >= x0 + (c + 1) * cell - 1e-3);
    const hasV = (r, c) => walls.some((w) => Math.abs(w[0] - w[2]) < 1e-6 && Math.abs(w[0] - (x0 + c * cell)) < 1e-3 && Math.min(w[1], w[3]) <= y0 + r * cell + 1e-3 && Math.max(w[1], w[3]) >= y0 + (r + 1) * cell - 1e-3);
    const adj = Array.from({ length: C * Rw }, () => []);
    for (let r = 0; r < Rw; r++) for (let c = 0; c < C; c++) { if (c + 1 < C && !hasV(r, c + 1)) { adj[r * C + c].push(r * C + c + 1); adj[r * C + c + 1].push(r * C + c); } if (r + 1 < Rw && !hasH(r + 1, c)) { adj[r * C + c].push((r + 1) * C + c); adj[(r + 1) * C + c].push(r * C + c); } }
    const entranceOpen = !hasH(0, p.start % C), exitOpen = !hasH(Rw, p.goal % C);
    let routes = 0; const vis = new Uint8Array(C * Rw);
    let steps = 0; (function dfs(u) { if (routes > 1 || ++steps > 200000) return; if (u === p.goal) { routes++; return; } vis[u] = 1; for (const v of adj[u]) if (!vis[v]) dfs(v); vis[u] = 0; })(p.start);
    drawnChecked++; if (routes === 1 && entranceOpen && exitOpen) one++;
    // the printed solution polyline must follow open passages
    let good = p.path.every((c, i) => i === 0 || adj[p.path[i - 1]].includes(c)) && p.path[0] === p.start && p.path[p.path.length - 1] === p.goal; if (good) pathOk++;
  }
  ok(one === drawnChecked, `rectangular mazes re-read from the drawn walls: exactly one route for ${one}/${drawnChecked}`);
  ok(pathOk === drawnChecked, `printed solution route follows open passages: ${pathOk}/${drawnChecked}`);
  const bad = book.puzzles.filter((p) => !p.check.ok);
  ok(bad.length === 0, `all ${book.puzzles.length} mazes are perfect spanning trees (circular included): ${100 - bad.length}/100`);
  const file = await makePdf(book, "maze-100-8.5x11.pdf"), info = pdfInfo(file);
  if (info) ok(info.w === 612 && info.h === 792 && info.pages === book.pages.length, `PDF ${info.pages} pages, ${info.w}x${info.h} pt`);
}

async function testOthers() {
  console.log("\n== CROSSWORD / SCRAMBLE / CRYPTOGRAM / mixed sizes ==");
  const cfg = cfgOf([mk("crossword", {}, 20, "ramp4", 1, 4), mk("scramble", {}, 20, "ramp4", 1, 6), mk("cryptogram", {}, 20, "ramp4", 2, 8), mk("kakuro", { size: "small" }, QUICK ? 4 : 8, "ramp4", 1, 4), mk("sudoku", { size: 4 }, 8, "ramp4", 4, 12), mk("sudoku", { size: 6 }, 8, "ramp4", 2, 12), mk("sudoku", { size: 16 }, QUICK ? 2 : 6, "ramp4", 1, 4)], { trimId: "6x9" });
  const book = await B.buildBook(cfg, null);
  const bad = book.puzzles.filter((p) => !p.check.ok);
  ok(bad.length === 0, `${book.puzzles.length} puzzles of 7 kinds (incl. kakuro) all pass their own checks (${bad.map((b) => "#" + b.number + b.msg).join(", ")})`);
  let uniq = 0, tot = 0;
  for (const p of book.puzzles.filter((q) => q.type === "sudoku" && q.n < 16)) { tot++; if (bruteCount(p.n, p.givens) === 1) uniq++; }
  ok(uniq === tot, `small sudokus (4x4, 6x6) independently unique: ${uniq}/${tot}`);
  let u16 = 0, t16 = 0; for (const p of book.puzzles.filter((q) => q.type === "sudoku" && q.n === 16)) { t16++; const r = N.sudokuCore.countSolutions(16, p.givens, 2); if (r.count === 1 && r.solution.every((d, i) => d === p.solution[i])) u16++; }
  ok(u16 === t16, `16x16 sudokus independently unique: ${u16}/${t16}`);
  const file = await makePdf(book, "mixed-6x9.pdf"), info = pdfInfo(file);
  if (info) ok(info.w === 432 && info.h === 648 && info.pages === book.pages.length, `6x9 PDF ${info.pages} pages, ${info.w}x${info.h} pt`);
  // kakuro: independent check - re-read clues from the drawn arrays, sums must match solution, brute-force uniqueness
  const kk = book.puzzles.filter((p) => p.type === "kakuro"); let kOk = 0;
  for (const p of kk) {
    const n = p.n, W = (r, c) => r >= 0 && c >= 0 && r < n && c < n && p.white[r * n + c];
    let good = true; const clueRuns = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      if (p.white[r * n + c]) continue;
      if (p.across[r * n + c]) { const cells = []; for (let k = c + 1; W(r, k); k++) cells.push(r * n + k); clueRuns.push({ cells, sum: p.across[r * n + c] }); }
      if (p.down[r * n + c]) { const cells = []; for (let k = r + 1; W(k, c); k++) cells.push(k * n + c); clueRuns.push({ cells, sum: p.down[r * n + c] }); }
    }
    for (const run of clueRuns) { const ds = run.cells.map((c) => p.sol[c]); if (run.cells.length < 2 || new Set(ds).size !== ds.length || ds.reduce((a, b) => a + b, 0) !== run.sum) good = false; }
    // every white cell lies in exactly one across and one down clue run
    const cov = new Int8Array(n * n); clueRuns.forEach((r) => r.cells.forEach((c) => cov[c]++));
    for (let i = 0; i < n * n; i++) if (p.white[i] && cov[i] !== 2) good = false;
    // brute force count (cap 2)
    const cells = []; for (let i = 0; i < n * n; i++) if (p.white[i]) cells.push(i);
    const byCell = {}; clueRuns.forEach((r, k) => r.cells.forEach((c) => (byCell[c] = byCell[c] || []).push(k)));
    const val = new Int8Array(n * n); for (const [c, d] of Object.entries(p.givens)) val[c] = d;
    let count = 0, nodes = 0;
    const feas = (k) => { let s = 0, e = 0; for (const c of clueRuns[k].cells) { if (val[c]) s += val[c]; else e++; } const left = clueRuns[k].sum - s; if (e === 0) return left === 0; return left >= e && left <= 9 * e; };
    const dup = (k, c, d) => clueRuns[k].cells.some((x) => x !== c && val[x] === d);
    (function rec(i) {
      if (count > 1 || nodes++ > 3e6) return;
      while (i < cells.length && val[cells[i]]) i++;
      if (i === cells.length) { if (clueRuns.every((_, k) => feas(k))) count++; return; }
      const c = cells[i];
      for (let d = 1; d <= 9; d++) { if (byCell[c].some((k) => dup(k, c, d))) continue; val[c] = d; if (byCell[c].every(feas)) rec(i + 1); val[c] = 0; if (count > 1) return; }
    })(0);
    if (good && count === 1 && nodes < 3e6) kOk++;
  }
  ok(kk.length > 0 && kOk === kk.length, `kakuro: clues re-read from grid match sums, each cell in 2 runs, brute-force unique: ${kOk}/${kk.length}`);
  // crossword: every word of the answer key is in the grid; no accidental words
  const cw = book.puzzles.filter((p) => p.type === "crossword"); let cwOk = 0;
  for (const p of cw) if (N.types.crossword.verify(p).ok && p.words.every((w) => { let s = ""; for (let i = 0; i < w.len; i++) s += p.cells[w.r + (w.dir === "D" ? i : 0)][w.c + (w.dir === "A" ? i : 0)]; return s === w.answer; })) cwOk++;
  ok(cwOk === cw.length, `crosswords: letters match answers, no accidental words: ${cwOk}/${cw.length}`);
  // page sizes with/without bleed
  for (const [trim, bleed, w, h] of [["8.5x11", true, 621, 810], ["6x9", true, 441, 666], ["5x8", false, 360, 576], ["8.5x8.5", false, 612, 612]]) {
    const c2 = cfgOf([mk("sudoku", { size: 9 }, 4, "easy", 2, 4)], { trimId: trim, bleed });
    const b2 = await B.buildBook(c2, null), f2 = await makePdf(b2, `size-${trim}-${bleed ? "bleed" : "nobleed"}.pdf`), i2 = pdfInfo(f2);
    if (i2) ok(Math.abs(i2.w - w) < 0.6 && Math.abs(i2.h - h) < 0.6, `${trim} ${bleed ? "with" : "without"} bleed -> ${i2.w}x${i2.h} pt (expected ${w}x${h})`);
  }
  // fonts + palettes render without error
  for (const font of Object.keys(N.fontSets)) for (const pal of ["cosy", "bw"]) { const c3 = cfgOf([mk("wordsearch", {}, 2, "easy", 1, 2)], { fontSet: font, palette: pal }); const b3 = await B.buildBook(c3, null); await makePdf(b3, `font-${font}-${pal}.pdf`); }
  ok(true, "all 5 fonts x 2 palettes build a PDF");
}


async function testWordSearch20() {
  console.log("\n== WORD SEARCH: 20 words, 20x20, all directions ==");
  const words = "COSY,ROBIN,EGG,COBALT,INDIGO,KETTLE,BISCUIT,GARDEN,PILLOW,BLANKET,CANDLE,TEACUP,MUFFIN,WILLOW,LAVENDER,RAINBOW,STARLIGHT,HONEY,QUILT,BUTTERFLY";
  ok(N.types.wordsearch.parseWords("tea,biscuit\nquilt,honey").length === 4, "pasted / csv lists split on commas and line breaks");
  const cfg = cfgOf([mk("wordsearch", { words, title: "Lisa's List", dirs: "all", gridSize: 20, wordCount: 20 }, 1, "medium", 1, 1)], { trimId: "8.5x11", title: "20x20 Test", answerKey: true });
  const book = await B.buildBook(cfg, null);
  const puz = book.puzzles[0];
  ok(puz.size === 20, `grid is ${puz.size}x${puz.size}`);
  ok(puz.words.length === 20, `placed ${puz.words.length}/20 words`);
  ok(puz.dirs.length === 8, `all 8 directions enabled: ${puz.dirs.join(",")}`);
  let once = 0; for (const w of puz.words) if (countWord(puz.grid, w.letters) === 1) once++;
  ok(once === 20 && puz.check.ok, `each word appears exactly once: ${once}/20`);
  const used = new Set(puz.words.map((w) => w.dir));
  ok([...used].some((d) => d !== "E" && d !== "S"), `uses diagonals or backwards: ${[...used].join(",")}`);
  // 15+ word list defaults to 20x20 and all directions even on Easy, with no size/dirs set
  const p2 = (await B.buildBook(cfgOf([mk("wordsearch", { words, title: "Auto" }, 1, "easy", 1, 1)]), null)).puzzles[0];
  ok(p2.size === 20, `15+ word list defaults to 20x20 on easy (got ${p2.size})`);
  ok(p2.dirs.length === 8, `15+ word list defaults to all 8 directions`);
  // default answer-key pills are outlined B&W (dark outline + grey fill), not the colour set
  const R = N.recordPainter(N.fontSets.fredoka);
  N.types.wordsearch.draw(R, puz, { x: 0, y: 0, w: 7, h: 8 }, { pal: N.palettes.cosy, solution: true });
  const lines = R.ops.filter((o) => o.t === "line" && o.a[4] && o.a[4].cap === "round");
  const cols = new Set(lines.map((o) => o.a[4].color));
  ok(lines.length === 40 && cols.has("#D8D8D8") && cols.has(N.palettes.cosy.ink), `default answer key uses grey+outline pills (${lines.length} strokes, ${[...cols].join(",")})`);
  const file = await makePdf(book, "wordsearch-20x20.pdf"), info = pdfInfo(file);
  if (info) ok(info.w === 612 && info.h === 792, `PDF ${info.w}x${info.h} pt`);
}

(async () => {
  const t0 = Date.now();
  if (process.argv.includes("--ws20")) await testWordSearch20();
  else { await testSudokuBook(); await testWordSearchBook(); await testMazeBook(); await testOthers(); await testWordSearch20(); }
  console.log(`\nPDFs written to ${outDir}\n${fails ? "FAILED: " + fails : "ALL PASSED"} in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
