/* Cosy Puzzle Creator — Word Scramble (anagram puzzles from cosy themes or your own words). */
(function (root) {
  const NS = (root.CBBP = root.CBBP || {});
  const COUNT_BY = { easy: 8, medium: 10, hard: 10, expert: 12 };
  const LEN_BY = { easy: [3, 6], medium: [5, 8], hard: [7, 10], expert: [8, 14] };

  let dict = null;
  const knownWords = () => (dict = dict || new Set(NS.themes.flatMap((t) => t.words.map(NS.wordLetters))));

  function scrambleWord(L, rng) {
    const known = knownWords();
    for (let i = 0; i < 80; i++) {
      const s = rng.shuffled(L.split("")).join("");
      if (s !== L && !(known.has(s))) return s;
    }
    const arr = L.split(""); arr.reverse(); return arr.join("");
  }
  function parseList(text) {
    const seen = new Set(), out = [];
    for (const raw of String(text || "").split(/[\n,;]+/)) {
      const disp = NS.cleanWord(raw), l = NS.wordLetters(disp);
      if (l.length < 3 || l.length > 14 || seen.has(l)) continue;
      seen.add(l); out.push({ display: disp.toUpperCase(), letters: l });
    }
    return out;
  }
  function generate(params, diff, seed) {
    const rng = NS.RNG(seed);
    let pool = parseList(params.words), title = (params.title || "").trim() || "Word Scramble";
    if (pool.length < 5) {
      const ids = params.themes && params.themes.length ? params.themes : NS.themes.map((t) => t.id);
      const t = NS.themeById(ids[(params._index || 0) % ids.length]) || NS.themes[0];
      pool = t.words.map((w) => ({ display: NS.cleanWord(w).toUpperCase(), letters: NS.wordLetters(w) })); title = t.name;
    }
    const want = Math.min(+params.wordCount || COUNT_BY[diff], pool.length);
    const [lo, hi] = LEN_BY[diff];
    let cand = pool.filter((w) => w.letters.length >= lo && w.letters.length <= hi);
    if (cand.length < want) cand = pool.slice().sort((a, b) => Math.abs(a.letters.length - (lo + hi) / 2) - Math.abs(b.letters.length - (lo + hi) / 2));
    const chosen = rng.shuffled(cand).slice(0, want);
    const items = chosen.map((w) => ({ answer: w.display, letters: w.letters, scrambled: scrambleWord(w.letters, rng).split("").join(" ") }));
    return { type: "scramble", seed, params, diff, title, items };
  }
  function verify(p) {
    let ok = true;
    for (const it of p.items) {
      const a = it.letters.split("").sort().join(""), b = it.scrambled.replace(/ /g, "").split("").sort().join("");
      if (a !== b || it.scrambled.replace(/ /g, "") === it.letters) ok = false;
    }
    return { ok, msg: ok ? "all scrambles are true anagrams" : "scramble mismatch" };
  }
  function draw(P, p, box, o = {}) {
    const pal = o.pal, n = p.items.length;
    if (o.mini) {
      const cols = n > 6 ? 2 : 1, per = Math.ceil(n / cols), cw = box.w / cols;
      let fs = Math.min(11, (box.h / per / 1.5) * 72 * 0.8);
      fs = Math.max(5, fs);
      p.items.forEach((it, i) => {
        const c = Math.floor(i / per), r = i % per;
        P.text(`${i + 1}. ${it.answer}`, box.x + c * cw + 0.05, box.y + (r + 0.8) * (fs * 1.5) / 72, { size: fs, color: pal.ink, font: "body", bold: true });
      });
      return;
    }
    const big = !!(p.params && p.params.largePrint);
    const maxLen = Math.max(...p.items.map((it) => it.letters.length));
    const rowH = box.h / n;
    const numW = 0.45;
    const tile = Math.min(0.5, rowH * 0.36, (box.w - numW) / maxLen - 0.04);
    p.items.forEach((it, i) => {
      const y = box.y + i * rowH + (rowH - (tile * 2 + 0.1)) / 2;
      P.text(`${i + 1}.`, box.x + numW - 0.1, y + tile / 2, { size: Math.min(16, tile * 72 * 0.6), bold: true, align: "right", base: "mid", font: "head", color: pal.accent });
      const L = it.letters.split(""), sc = it.scrambled.replace(/ /g, "").split("");
      sc.forEach((ch, k) => {
        const x = box.x + numW + k * (tile + 0.04);
        P.rect(x, y, tile, tile, { fill: pal.light, stroke: pal.accent, lw: 0.8, r: tile * 0.22 });
        P.text(ch, x + tile / 2, y + tile / 2, { size: tile * 72 * 0.6, bold: true, align: "center", base: "mid", font: "body", color: pal.ink });
      });
      L.forEach((ch, k) => {
        const x = box.x + numW + k * (tile + 0.04);
        P.line(x + 0.02, y + tile * 2 + 0.1, x + tile - 0.02, y + tile * 2 + 0.1, { lw: 1, color: pal.grid, cap: "round" });
        if (o.solution) P.text(ch, x + tile / 2, y + tile * 1.55 + 0.1, { size: tile * 72 * 0.6, bold: true, align: "center", base: "mid", font: "body", color: pal.solved });
      });
    });
  }
  NS.types.scramble = {
    id: "scramble", label: "Word Scramble", icon: "🔀", cosyName: "Word Scramble",
    blurb: "Unscramble the letters. Longer words as the levels go up.",
    fields: [
      { key: "themes", label: "Cosy themes (each puzzle uses the next theme)", type: "themes", default: ["cosy-home", "tea-coffee", "baking", "garden", "kawaii-animals", "winter"] },
      { key: "words", label: "…or type your own words (one per line or separated by commas)", type: "textarea", default: "" },
      { key: "title", label: "Title for your own list (optional)", type: "text", default: "" },
      { key: "wordCount", label: "Words per puzzle", type: "select", default: "", options: [["", "Auto"], [6, "6"], [8, "8"], [10, "10"], [12, "12"]] },
      { key: "largePrint", label: "Large print", type: "check", default: false }
    ],
    difficulties: ["easy", "medium", "hard", "expert"],
    recommended() { return { perPage: 1, solPerPage: 6 }; },
    generate, verify,
    describe(p) { return `${p.items.length} scrambled words`; },
    minPt() { return 14; },
    howTo() { return ["Unscramble the letters in each row to spell a word that fits the title of the puzzle.", "Write one letter on each line. Answers are at the back of the book."]; },
    draw
  };
})(typeof window !== "undefined" ? window : globalThis);
