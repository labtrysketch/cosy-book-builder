/* Cosy Puzzle Creator — Word Search (themed lists, directions by difficulty, every word appears exactly once). */
(function (root) {
  const NS = (root.CBBP = root.CBBP || {});
  const DIRS = {
    E: [1, 0], S: [0, 1], SE: [1, 1], NE: [1, -1],
    W: [-1, 0], N: [0, -1], NW: [-1, -1], SW: [-1, 1]
  };
  const DIR_SETS = {
    easy: ["E", "S"],
    medium: ["E", "S", "SE", "NE"],
    hard: ["E", "S", "SE", "NE", "W", "N", "NW", "SW"],
    expert: ["E", "S", "SE", "NE", "W", "N", "NW", "SW"]
  };
  const SIZE_BY = { easy: 12, medium: 15, hard: 17, expert: 20 };
  const COUNT_BY = { easy: 9, medium: 13, hard: 17, expert: 22 };
  const LARGE_SIZE = { easy: 10, medium: 12, hard: 14, expert: 16 };
  const LARGE_COUNT = { easy: 7, medium: 9, hard: 12, expert: 15 };
  const FREQ = "EEEEEEEEEEEEAAAAAAAAARRRRRRRRIIIIIIIOOOOOOOTTTTTTNNNNNNSSSSSLLLLCCCCUUUDDDPPPMMMHHHGGBBFFYYWKVXZJQ";

  function parseWords(text) {
    const seen = new Set(), out = [];
    for (const raw of String(text || "").split(/[\n,;]+/)) {
      const disp = NS.cleanWord(raw), letters = NS.wordLetters(disp);
      if (letters.length < 3 || letters.length > 20 || seen.has(letters)) continue;
      seen.add(letters); out.push({ display: disp.toUpperCase(), letters });
    }
    return out;
  }
  function themeWords(ids) {
    const out = [], seen = new Set();
    for (const id of ids) { const t = NS.themeById(id); if (!t) continue; for (const w of t.words) { const l = NS.wordLetters(w); if (!seen.has(l)) { seen.add(l); out.push({ display: NS.cleanWord(w).toUpperCase(), letters: l }); } } }
    return out;
  }
  /* choose `count` words without any word hiding inside another (e.g. STAR inside STARFISH) */
  function pickWords(pool, count, rng, maxLen) {
    const shuffled = rng.shuffled(pool.filter((w) => w.letters.length <= maxLen));
    const chosen = [];
    for (const w of shuffled) {
      if (chosen.length >= count) break;
      const clash = chosen.some((c) => c.letters.includes(w.letters) || w.letters.includes(c.letters) || c.letters === [...w.letters].reverse().join("") || c.letters.includes([...w.letters].reverse().join("")) || w.letters.includes([...c.letters].reverse().join("")));
      if (!clash) chosen.push(w);
    }
    return chosen;
  }

  function placeAll(size, words, dirNames, rng, overlapBias) {
    const grid = Array.from({ length: size }, () => Array(size).fill(""));
    const placed = [];
    const order = words.slice().sort((a, b) => b.letters.length - a.letters.length);
    for (const w of order) {
      const L = w.letters, cands = [];
      for (const dn of dirNames) {
        const [dx, dy] = DIRS[dn];
        for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
          const ex = x + dx * (L.length - 1), ey = y + dy * (L.length - 1);
          if (ex < 0 || ex >= size || ey < 0 || ey >= size) continue;
          let ok = true, ov = 0;
          for (let i = 0; i < L.length; i++) {
            const g = grid[y + dy * i][x + dx * i];
            if (g && g !== L[i]) { ok = false; break; }
            if (g) ov++;
          }
          if (ok && ov < L.length) cands.push({ x, y, dn, dx, dy, ov });
        }
      }
      if (!cands.length) return null;
      let pick;
      if (overlapBias > 0 && rng.chance(overlapBias)) {
        const mx = Math.max(...cands.map((c) => c.ov));
        pick = rng.pick(cands.filter((c) => c.ov === mx));
      } else pick = rng.pick(cands.filter((c) => c.ov === 0).length ? cands.filter((c) => c.ov === 0) : cands);
      for (let i = 0; i < L.length; i++) grid[pick.y + pick.dy * i][pick.x + pick.dx * i] = L[i];
      placed.push({ display: w.display, letters: L, x: pick.x, y: pick.y, dx: pick.dx, dy: pick.dy, dir: pick.dn });
    }
    return { grid, placed };
  }
  /* every placement of `word` in the grid (all 8 directions, deduped by cell set) */
  function occurrences(grid, size, L) {
    const sets = new Set();
    for (const dn of Object.keys(DIRS)) {
      const [dx, dy] = DIRS[dn];
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const ex = x + dx * (L.length - 1), ey = y + dy * (L.length - 1);
        if (ex < 0 || ex >= size || ey < 0 || ey >= size) continue;
        let ok = true;
        for (let i = 0; i < L.length; i++) if (grid[y + dy * i][x + dx * i] !== L[i]) { ok = false; break; }
        if (ok) {
          const cells = []; for (let i = 0; i < L.length; i++) cells.push((y + dy * i) * size + (x + dx * i));
          sets.add(cells.sort((a, b) => a - b).join(","));
        }
      }
    }
    return sets.size;
  }
  function fill(grid, size, rng, diff, letters) {
    const uniq = [...new Set(letters.join(""))];
    const g = grid.map((r) => r.slice());
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!g[y][x]) {
      g[y][x] = diff === "expert" && rng.chance(0.55) ? rng.pick(uniq) : diff === "hard" && rng.chance(0.3) ? rng.pick(uniq) : FREQ[rng.int(FREQ.length)];
    }
    return g;
  }

  function generate(params, diff, seed) {
    const rng = NS.RNG(seed);
    const large = !!params.largePrint;
    let pool;
    const custom = parseWords(params.words);
    let themeName = "";
    if (custom.length >= 4) { pool = custom; themeName = (params.title || "").trim() || "Word Search"; }
    else {
      const ids = (params.themes && params.themes.length ? params.themes : NS.themes.map((t) => t.id));
      const themeId = ids[(params._index || 0) % ids.length];
      const t = NS.themeById(themeId) || NS.themes[0];
      pool = themeWords([t.id]); themeName = t.name;
      if (params.mixThemes) { pool = themeWords(ids); themeName = "Cosy Mix"; }
    }
    const listed = custom.length >= 4;
    const longList = listed && custom.length >= 15;
    let size = +params.gridSize || (longList ? 20 : (large ? LARGE_SIZE[diff] : SIZE_BY[diff]));
    const autoCount = listed ? listedAutoCount(diff, large, size) : (large ? LARGE_COUNT[diff] : COUNT_BY[diff]);
    let want = +params.wordCount || autoCount;
    want = Math.min(want, pool.length);
    const ALLDIRS = ["E", "S", "SE", "NE", "W", "N", "NW", "SW"];
    const dirNames = params.dirs === "all" || (params.dirs !== "level" && longList) ? ALLDIRS : DIR_SETS[diff];
    const lockSize = !!+params.gridSize || longList;
    const minWant = Math.min(4, pool.length);
    for (let n = want; n >= minWant; n -= Math.max(1, Math.ceil(want / 8))) {
      const built = tryBuild(pool, n, size, lockSize, dirNames, diff, rng, themeName, params, seed);
      if (built) return built;
    }
    throw new Error("Could not fit " + want + " words on a " + size + " × " + size + " grid. Change Words per puzzle to a smaller number, or choose a larger Grid size.");
  }

  /* Auto + a pasted list uses a difficulty-sized handful, scaled up on larger grids (about 18 on 20×20 Hard). */
  function listedAutoCount(diff, large, size) {
    const base = (large ? LARGE_COUNT : COUNT_BY)[diff] || 12;
    const ref = (large ? LARGE_SIZE : SIZE_BY)[diff] || 15;
    if (size <= ref) return base;
    return Math.max(base, Math.round(base + (size - ref) * 0.35));
  }

  function tryBuild(pool, want, size, lockSize, dirNames, diff, rng, themeName, params, seed) {
    for (let attempt = 0; attempt < 80; attempt++) {
      const r = rng.fork("p" + want + "-" + attempt);
      const sz = lockSize ? size : size + Math.floor(attempt / 15);
      const words = pickWords(pool, want, r, sz);
      if (words.length < Math.min(4, want)) continue;
      const placedRes = placeAll(sz, words, dirNames, r, diff === "expert" ? 0.7 : diff === "hard" ? 0.35 : 0.1);
      if (!placedRes) continue;
      for (let fillTry = 0; fillTry < 40; fillTry++) {
        const g = fill(placedRes.grid, sz, r, diff, words.map((w) => w.letters));
        if (placedRes.placed.every((w) => occurrences(g, sz, w.letters) === 1)) {
          return {
            type: "wordsearch", seed, params, diff, size: sz, grid: g.map((row) => row.join("")),
            words: placedRes.placed, title: themeName, dirs: dirNames,
            bank: words.map((w) => w.display).sort((a, b) => a.localeCompare(b))
          };
        }
      }
    }
    return null;
  }

  function verify(p) {
    const size = p.size, g = p.grid.map((r) => r.split(""));
    let ok = g.length === size;
    const msgs = [];
    for (const w of p.words) {
      let lettersOk = true;
      for (let i = 0; i < w.letters.length; i++) if (g[w.y + w.dy * i][w.x + w.dx * i] !== w.letters[i]) lettersOk = false;
      const n = occurrences(g, size, w.letters);
      if (!lettersOk) { ok = false; msgs.push(w.display + " missing from solution position"); }
      if (n !== 1) { ok = false; msgs.push(w.display + " appears " + n + " times"); }
    }
    return { ok, msg: ok ? "every word appears exactly once" : msgs.join("; ") };
  }

  function layoutBank(P, p, box, o) {
    const big = !!(p.params && p.params.largePrint);
    for (const fb of big ? [14, 13, 12, 11, 10] : [12, 11, 10, 9, 8, 7]) {
      let maxW = 0;
      for (const w of p.bank) maxW = Math.max(maxW, P.measure(w, fb, { bold: false, font: "body" }));
      const cols = Math.max(2, Math.min(5, Math.floor(box.w / (maxW + 0.3))));
      const rows = Math.ceil(p.bank.length / cols);
      const lineH = (fb * 1.5) / 72;
      const bankH = rows * lineH + 0.34;
      const side = Math.min(box.w, box.h - bankH - 0.12);
      if (side >= Math.min(box.w, box.h) * 0.62 || fb === 7 || (big && fb === 10)) return { fb, cols, rows, lineH, bankH, side };
    }
  }

  function draw(P, p, box, o = {}) {
    const pal = o.pal, n = p.size, mini = !!o.mini;
    let L = null, gridBox;
    if (mini) { const side = Math.min(box.w, box.h); gridBox = { x: box.x + (box.w - side) / 2, y: box.y + (box.h - side) / 2, side }; }
    else {
      L = layoutBank(P, p, box, o);
      const used = L.side + 0.2 + L.bankH - 0.1;
      gridBox = { x: box.x + (box.w - L.side) / 2, y: box.y + Math.max(0, (box.h - used) * 0.35), side: L.side };
    }
    const cell = gridBox.side / n, gx = gridBox.x, gy = gridBox.y;
    const big = !!(p.params && p.params.largePrint);
    if (o.solution) {
      // Default: crisp B&W grey pills with a dark outline (KDP-friendly). Colour is an opt-in for printables.
      const colorful = !!(p.params && p.params.colorPills);
      const pills = colorful ? (pal.pills || ["#7ED6E8", "#8FB4F2", "#B9A7F0", "#A8E0C8", "#F8D9A0", "#C9B8F5"]) : null;
      for (let i = 0; i < p.words.length; i++) {
        const w = p.words[i];
        const x1 = gx + (w.x + 0.5) * cell, y1 = gy + (w.y + 0.5) * cell;
        const e = w.letters.length - 1;
        const x2 = gx + (w.x + w.dx * e + 0.5) * cell, y2 = gy + (w.y + w.dy * e + 0.5) * cell;
        if (colorful) {
          P.line(x1, y1, x2, y2, { lw: cell * 72 * 0.78, color: pills[i % pills.length], cap: "round" });
        } else {
          P.line(x1, y1, x2, y2, { lw: cell * 72 * 0.86, color: pal.ink, cap: "round" });
          P.line(x1, y1, x2, y2, { lw: cell * 72 * 0.70, color: "#D8D8D8", cap: "round" });
        }
      }
    }
    // frame + faint cell guide dots for cosy look
    P.rect(gx, gy, gridBox.side, gridBox.side, { stroke: pal.grid, lw: Math.max(0.6, cell * 72 * 0.05), r: cell * 0.12 });
    const inSol = new Set();
    if (o.solution) for (const w of p.words) for (let i = 0; i < w.letters.length; i++) inSol.add((w.y + w.dy * i) * n + (w.x + w.dx * i));
    const fsz = cell * 72 * (big ? 0.62 : 0.58);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const on = !o.solution || inSol.has(y * n + x);
      P.text(p.grid[y][x], gx + (x + 0.5) * cell, gy + (y + 0.5) * cell, {
        size: fsz, bold: true, align: "center", base: "mid", font: "body", color: on ? (o.solution ? pal.ink : pal.ink) : pal.thin
      });
    }
    if (mini) return;
    // word bank
    const by = gy + gridBox.side + 0.2;
    P.text("Find these words", box.x + box.w / 2, by, { size: L.fb + 2, font: "head", align: "center", base: "mid", color: pal.accent });
    const colW = box.w / L.cols;
    const per = L.rows;
    p.bank.forEach((w, i) => {
      const c = Math.floor(i / per), r = i % per;
      const x = box.x + c * colW + colW / 2, y = by + 0.2 + (r + 0.5) * L.lineH;
      P.text(w, x, y, { size: L.fb, align: "center", base: "mid", font: "body", color: pal.ink, bold: false });
    });
  }

  const type = {
    id: "wordsearch", label: "Word Search", icon: "🔤", cosyName: "Word Search",
    blurb: "Paste or upload your own list, or use a cosy theme. 15+ words default to a 20×20 grid in all 8 directions.",
    fields: [
      { key: "themes", label: "Cosy themes (each puzzle uses the next theme)", type: "themes", default: ["cosy-home", "tea-coffee", "winter", "garden", "baking", "kawaii-animals"] },
      { key: "words", label: "…or type / paste your own words (one per line or separated by commas). If you fill this in, it's used instead of the themes.", type: "wordlist", default: "" },
      { key: "title", label: "Title for your own list (optional)", type: "text", default: "" },
      { key: "gridSize", label: "Grid size", type: "select", default: "", options: [["", "Auto (20 × 20 when you paste 15+ words, otherwise grows with difficulty)"], [10, "10 × 10"], [12, "12 × 12"], [15, "15 × 15"], [18, "18 × 18"], [20, "20 × 20"], [25, "25 × 25"]] },
      { key: "wordCount", label: "Words per puzzle", type: "select", default: "", options: [["", "Auto (handful from your list)"], [6, "6"], [8, "8"], [10, "10"], [12, "12"], [15, "15"], [18, "18"], [20, "20"], [24, "24"]] },
      { key: "dirs", label: "Word directions", type: "select", default: "", options: [["", "Auto (all 8 directions when you paste 15+ words, otherwise follows difficulty)"], ["all", "All 8 directions (across, down, diagonal and backwards)"], ["level", "Follow the difficulty (Easy = across & down only)"]] },
      { key: "largePrint", label: "Large print (fewer words, bigger letters)", type: "check", default: false },
      { key: "colorPills", label: "Colourful answer-key highlights (optional, for Etsy printables — leave off for KDP)", type: "check", default: false }
    ],
    difficulties: ["easy", "medium", "hard", "expert"],
    recommended(params) { return { perPage: 1, solPerPage: 4 }; },
    generate, verify,
    describe(p) { return `${p.size}x${p.size}, ${p.words.length} words, directions: ${p.dirs.join("/")}`; },
    minPt(params, box) {
      const d = "medium"; const n = +params.gridSize || (params.largePrint ? LARGE_SIZE[d] : SIZE_BY[d]);
      return (Math.min(box.w, box.h * 0.75) / n) * 72 * 0.58;
    },
    howTo(params) {
      const all = params && (params.dirs === "all" || (params.dirs !== "level" && parseWords(params.words).length >= 15));
      return ["Find every word in the word bank. Words are hidden in the letter grid, and each one appears exactly once.",
              all ? "Words hide in every direction: across, down, diagonal, and backwards." :
              "Easy puzzles read across and down. Medium adds diagonals. Hard and Expert also hide words backwards, so look in every direction!",
              "Circle each word as you find it, then tick it off the list."];
    },
    draw, parseWords, DIR_SETS
  };
  NS.types.wordsearch = type;
})(typeof window !== "undefined" ? window : globalThis);
