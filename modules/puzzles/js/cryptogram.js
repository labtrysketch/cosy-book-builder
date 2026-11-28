/* Cosy Puzzle Creator — Cryptogram (letter-substitution cosy sayings; original text, or your own). */
(function (root) {
  const NS = (root.CBBP = root.CBBP || {});
  const Q = [
    "A warm cup of tea makes everything feel possible.",
    "Cosy is a feeling you can make anywhere.",
    "Little moments of calm add up to a happy day.",
    "Happiness is a soft blanket and a good book.",
    "Kindness costs nothing and warms everyone.",
    "Slow mornings are the best kind of mornings.",
    "Home is where the kettle is always on.",
    "A candle in the window says you are welcome here.",
    "Every snowflake is different and so are you.",
    "Rainy days were made for blankets and biscuits.",
    "The best stories are read twice by the fire.",
    "Be gentle with yourself, you are doing your best.",
    "A small garden can grow a very big smile.",
    "Cuddles are free and always in season.",
    "Cookies taste better when shared with a friend.",
    "Take a deep breath and let the day be soft.",
    "A cosy corner is all you need to feel at home.",
    "Autumn leaves remind us that change can be beautiful.",
    "Warm socks and a quiet evening, that is the dream.",
    "Good things come to those who bake.",
    "Even the longest winter ends in blossoms.",
    "Hot cocoa fixes almost everything, and marshmallows fix the rest.",
    "Wrap yourself in kindness and the world feels warmer.",
    "There is always time for one more cup of tea.",
    "A puzzle a day keeps the busy mind at play.",
    "Sunshine on the windowsill makes a sleepy cat very happy.",
    "Small steps in a cosy direction still take you somewhere lovely.",
    "A good friend is like a warm quilt on a cold night.",
    "When the world feels loud, find a quiet corner and a cup of something warm.",
    "The simplest pleasures, like fresh bread and soft pillows, are often the best ones.",
    "Gratitude turns an ordinary afternoon into a little celebration.",
    "A cosy home is built from small kindnesses, soft lights and plenty of laughter.",
    "Pour yourself a cup of tea, open a book, and let the afternoon wander off without you.",
    "On the coldest days, the warmest place is a kitchen filled with the smell of baking.",
    "Rest is not a reward you earn, it is part of the garden that helps you grow.",
    "The best adventures end with a hot drink, a soft chair and a story to tell.",
    "Light a candle, put on your slippers and let the rest of the world wait until tomorrow.",
    "Snow falls quietly outside while inside the fire crackles and everybody feels perfectly at home.",
    "Make time for the little things, because someday you will look back and realise they were the big things.",
    "A handwritten note, a homemade cookie and a cheerful hello can brighten a stranger's whole week.",
    "Some days are for doing everything, and some days are for doing a puzzle under a blanket, and both are wonderful.",
    "If you can find joy in a rainy afternoon, a crossword and a plate of biscuits, you have already won the day.",
    "Spring always comes, so be patient with the cold, tend your seeds and trust that blossoms are on their way.",
    "The kind of magic that matters most is a warm welcome, a full teapot and someone who is happy you came.",
    "Plant a little hope, water it with patience, and soon your window box will be bursting with surprises.",
    "Lazy Sundays, fluffy blankets, sleepy cats and a pot of tea are the ingredients of a perfectly gentle life.",
    "Sometimes the best thing to do is nothing at all, so sit by the window and watch the world drift by.",
    "Be the person who brings cookies, kind words and a little sunshine to every room you walk into.",
    "Every cosy evening begins with the same lovely decision to stop rushing and simply be here.",
    "Soft light, warm tea, a good book and nowhere to be, that is my favourite kind of weather."
  ];
  const GEN_RANGE = { easy: [20, 60], medium: [55, 95], hard: [75, 125], expert: [90, 170] };
  const HINTS = { easy: 3, medium: 2, hard: 0, expert: 0 };
  const letterCount = (s) => (s.match(/[A-Za-z]/g) || []).length;
  const ALPHA = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

  function derange(rng) {
    for (let t = 0; t < 500; t++) {
      const perm = rng.shuffled(ALPHA.split(""));
      if (perm.every((c, i) => c !== ALPHA[i])) return perm;
    }
    const p = ALPHA.split(""); p.push(p.shift()); return p;       // rotate by 1: always a derangement
  }
  function generate(params, diff, seed) {
    const rng = NS.RNG(seed);
    let text = String(params.text || "").trim();
    let attribution = "";
    const customs = text.split(/\n+/).map((s) => s.trim()).filter((s) => letterCount(s) >= 12);
    if (customs.length) text = customs[(params._index || 0) % customs.length];
    else {
      const [lo, hi] = GEN_RANGE[diff];
      let pool = Q.filter((q) => letterCount(q) >= lo && letterCount(q) <= hi);
      if (!pool.length) pool = Q;
      const idx = ((params._index || 0) + rng.int(pool.length)) % pool.length;
      // spread picks: use a seeded shuffle of the pool, indexed by puzzle number
      const order = NS.RNG(String(params._bookSeed || "q") + diff).shuffled(pool.map((_, i) => i));
      text = pool[order[(params._index || 0) % order.length]];
      attribution = "a cosy thought";
    }
    const key = derange(rng);                  // plain letter -> cipher letter
    const enc = (s) => s.replace(/[A-Za-z]/g, (ch) => key[ALPHA.indexOf(ch.toUpperCase())]);
    const plain = text.toUpperCase();
    const cipher = enc(plain);
    const used = [...new Set(plain.replace(/[^A-Z]/g, ""))];
    // hints: reveal some plain letters (by cipher letter)
    const nh = Math.min(HINTS[diff], used.length - 3);
    const hints = rng.shuffled(used).slice(0, Math.max(0, nh));
    const patri = diff === "expert";            // no word breaks, groups of five
    return { type: "cryptogram", seed, params, diff, plain, cipher, key: key.join(""), hints, patri, attribution, title: "Cryptogram" };
  }
  function verify(p) {
    const key = p.key.split("");
    const bij = new Set(key).size === 26 && key.every((c, i) => c !== ALPHA[i]);
    const dec = p.cipher.replace(/[A-Z]/g, (ch) => ALPHA[key.indexOf(ch)]);
    const ok = bij && dec === p.plain;
    return { ok, msg: ok ? "cipher is one-to-one and decodes correctly" : "cipher error" };
  }
  function tokens(p) {
    // returns list of "words": arrays of cells {c, pl, isLetter}
    const out = [];
    if (p.patri) {
      const letters = [];
      for (let i = 0; i < p.cipher.length; i++) if (/[A-Z]/.test(p.cipher[i])) letters.push({ c: p.cipher[i], pl: p.plain[i], letter: true });
      for (let i = 0; i < letters.length; i += 5) out.push(letters.slice(i, i + 5));
      return out;
    }
    const cw = p.cipher.split(/\s+/), pw = p.plain.split(/\s+/);
    cw.forEach((w, i) => out.push(w.split("").map((c, k) => ({ c, pl: pw[i][k], letter: /[A-Z]/.test(c) }))));
    return out;
  }
  function draw(P, p, box, o = {}) {
    const pal = o.pal, mini = !!o.mini;
    const toks = tokens(p);
    const fs0 = mini ? 0.26 : 0.44;
    let cw = fs0, layout;
    const place = (cw) => {
      const gap = cw * 0.55, lineH = cw * (mini ? 1.5 : 2.2);
      let x = 0, line = 0; const cells = [];
      for (const w of toks) {
        const wW = w.length * cw + (w.some((x) => !x.letter) ? 0 : 0);
        if (x > 0 && x + wW > box.w + 1e-6) { line++; x = 0; }
        w.forEach((cell, k) => cells.push({ cell, x: x + k * cw, line }));
        x += wW + gap;
      }
      return { cells, lines: line + 1, lineH, gap, h: (line + 1) * lineH };
    };
    const foot = mini ? 0 : box.h > 4.4 ? 1.0 : 0.45;
    for (; cw > 0.1; cw -= 0.01) { layout = place(cw); if (layout.h <= box.h - foot - (mini ? 0 : 0.2)) break; }
    const widest = Math.min(cw, 0.5);
    cw = widest; layout = place(cw);
    const top = box.y + (mini ? 0 : Math.max(0, (box.h - foot - layout.h) / 3));
    const hintSet = new Set(p.hints);
    layout.cells.forEach(({ cell, x, line }) => {
      const px = box.x + x, py = top + line * layout.lineH;
      if (!cell.letter) { P.text(cell.c, px + cw / 2, py + (mini ? cw * 0.55 : cw * 0.5), { size: cw * 72 * 0.62, align: "center", base: "mid", font: "body", color: pal.ink, bold: true }); return; }
      const fsz = cw * 72 * (mini ? 0.62 : 0.5);
      if (!mini) P.text(cell.c, px + cw / 2, py + cw * 0.5, { size: fsz, align: "center", base: "mid", font: "body", bold: true, color: pal.ink });
      const uy = py + (mini ? cw * 1.0 : cw * 1.6);
      if (!mini) P.line(px + cw * 0.08, uy + cw * 0.5, px + cw * 0.92, uy + cw * 0.5, { lw: 0.9, color: pal.grid, cap: "round" });
      const isHint = hintSet.has(cell.pl);
      if (mini) P.text(cell.pl, px + cw / 2, py + cw * 0.55, { size: cw * 72 * 0.62, align: "center", base: "mid", font: "body", bold: true, color: pal.solved });
      else if (o.solution || isHint) P.text(cell.pl, px + cw / 2, uy + cw * 0.2, { size: fsz, align: "center", base: "mid", font: "body", bold: true, color: o.solution && !isHint ? pal.solved : pal.accent });
    });
    if (mini) return;
    const strip = box.h > 4.4;
    const hy = box.y + box.h - (strip ? 0.85 : 0.3);
    if (p.attribution) P.text("- " + p.attribution, box.x + box.w, hy - 0.12, { size: 11, align: "right", font: "body", color: pal.muted });
    if (strip) {
      const sw = box.w / 26, sy = box.y + box.h - 0.55;
      P.text("Letters I've used:", box.x, sy - 0.05, { size: 9, font: "body", color: pal.muted });
      for (let i = 0; i < 26; i++) {
        const x = box.x + i * sw;
        P.rect(x + 0.01, sy + 0.04, sw - 0.02, 0.3, { stroke: pal.thin, lw: 0.5, r: 0.04 });
        P.text(ALPHA[i], x + sw / 2, sy + 0.19, { size: Math.min(11, sw * 72 * 0.55), align: "center", base: "mid", font: "body", color: pal.ink });
      }
    }
    if (p.patri) P.text("Expert: no word breaks, letters in groups of five.", box.x, hy - 0.12, { size: 9, font: "body", color: pal.muted });
    else if (p.hints.length) P.text(`Hint: ${p.hints.length} letter${p.hints.length > 1 ? "s are" : " is"} already filled in for you.`, box.x, hy - 0.12, { size: 9, font: "body", color: pal.muted });
  }
  NS.types.cryptogram = {
    id: "cryptogram", label: "Cryptogram", icon: "🔐", cosyName: "Cryptogram",
    blurb: "Crack the code: every letter stands for another. Cosy sayings, or paste your own.",
    fields: [
      { key: "text", label: "Optional: your own sayings (one per line). Leave blank to use the built-in cosy sayings.", type: "textarea", default: "" }
    ],
    difficulties: ["easy", "medium", "hard", "expert"],
    recommended() { return { perPage: 2, solPerPage: 8 }; },
    generate, verify,
    describe(p) { return `${p.plain.replace(/[^A-Z]/g, "").length} letters, ${p.hints.length} hints${p.patri ? ", no word breaks" : ""}`; },
    minPt() { return 14; },
    howTo() { return ["Each letter in the secret message has been swapped for a different letter. The same letter is always swapped for the same one.", "Look for short words and common letters like E, T and A. Write your guesses on the lines below the code letters.", "Easy puzzles give you a few letters to start. Expert puzzles have no word breaks."]; },
    draw, quotes: Q
  };
})(typeof window !== "undefined" ? window : globalThis);
