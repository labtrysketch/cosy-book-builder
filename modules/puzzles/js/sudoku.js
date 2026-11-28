/* Cosy Puzzle Creator — Sudoku puzzle type (generation lives in sudoku-core.js). */
(function (root) {
  const NS = (root.CBBP = root.CBBP || {});
  const C = () => NS.sudokuCore;
  const SYM = "123456789ABCDEFG";

  const type = {
    id: "sudoku", label: "Sudoku", icon: "🔢", cosyName: "Sudoku",
    blurb: "4×4 to 16×16, graded by solving technique, every puzzle checked for exactly one solution.",
    fields: [
      { key: "size", label: "Grid size", type: "select", default: 9, options: [[4, "4×4 (tiny, for kids)"], [6, "6×6 (small)"], [9, "9×9 (classic)"], [16, "16×16 (super)"]] },
      { key: "largePrint", label: "Large print (bigger, bolder numbers, a few extra clues)", type: "check", default: false },
      { key: "symmetric", label: "Mirror-pattern clues (looks extra neat)", type: "check", default: false }
    ],
    difficulties: ["easy", "medium", "hard", "expert"],
    recommended(params) { return { perPage: params.largePrint ? 1 : params.size >= 16 ? 1 : params.size === 9 ? 2 : 2, solPerPage: params.size >= 16 ? 4 : params.size === 9 ? 6 : 12 }; },
    generate(params, diff, seed) {
      const n = +params.size || 9;
      const p = C().generate(n, diff, seed, { symmetric: !!params.symmetric, largePrint: !!params.largePrint });
      return {
        type: "sudoku", seed, params, diff, n, givens: p.givens, solution: p.solution, clues: p.clues,
        grade: p.grade, achieved: p.achieved, label: n < 9 ? diff : p.achieved
      };
    },
    verify(p) { const v = C().verify(p); return { ok: v.ok, msg: v.ok ? "unique solution" : "NOT unique / mismatch" }; },
    describe(p) { return `${p.n}x${p.n}, ${p.clues} clues, hardest technique: ${p.grade.hardest}`; },
    minPt(params, box) { const n = +params.size || 9; const cell = Math.min(box.w, box.h) / n; return cell * 72 * (params.largePrint ? 0.66 : 0.58); },
    howTo(params) {
      const n = +params.size || 9, br = C().BOX[n];
      const syms = n === 16 ? "the numbers 1-9 and the letters A-G" : `the numbers 1 to ${n}`;
      return [`Fill every empty square so that each row, each column and each ${br[0]}×${br[1]} box contains ${syms} exactly once.`,
              "Every puzzle has exactly one solution and can be solved with logic alone - no guessing needed.",
              "Answers are at the back of the book."];
    },
    draw(P, p, box, o = {}) {
      const pal = o.pal, n = p.n, geo = C().geometry(n);
      const side = Math.min(box.w, box.h), cell = side / n;
      const gx = box.x + (box.w - side) / 2, gy = box.y + (box.h - side) / 2;
      const thin = Math.max(0.35, Math.min(1.0, cell * 72 * 0.03)), thick = thin * 3.2;
      const big = !!(p.params && p.params.largePrint);
      // soft box shading (cosy palette only)
      if (pal.tint && pal !== NS.palettes.bw) {
        for (let b = 0; b < n; b++) {
          const across = n / geo.bc, bx = b % across, by = Math.floor(b / across);
          if ((bx + by) % 2 === 0) P.rect(gx + bx * geo.bc * cell, gy + by * geo.br * cell, geo.bc * cell, geo.br * cell, { fill: pal.tint });
        }
      }
      for (let i = 0; i <= n; i++) {
        const vb = i % geo.bc === 0, hb = i % geo.br === 0;
        P.line(gx + i * cell, gy, gx + i * cell, gy + side, { lw: vb ? thick : thin, color: vb ? pal.grid : pal.thin, cap: "square" });
        P.line(gx, gy + i * cell, gx + side, gy + i * cell, { lw: hb ? thick : thin, color: hb ? pal.grid : pal.thin, cap: "square" });
      }
      const fsz = cell * 72 * (big ? 0.66 : 0.58);
      for (let c = 0; c < n * n; c++) {
        const r = Math.floor(c / n), col = c % n, cx = gx + (col + 0.5) * cell, cy = gy + (r + 0.5) * cell;
        if (p.givens[c] >= 0) P.text(SYM[p.givens[c]], cx, cy, { size: fsz, bold: true, align: "center", base: "mid", color: pal.ink, font: "body" });
        else if (o.solution) P.text(SYM[p.solution[c]], cx, cy, { size: fsz, align: "center", base: "mid", color: pal.solved, font: "body" });
      }
    }
  };
  NS.types.sudoku = type;
})(typeof window !== "undefined" ? window : globalThis);
