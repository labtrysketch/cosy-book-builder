/* Puzzle Creator add-on: technique-graded Sudoku with EXACT counts per level (e.g. 50 Easy / 50 Medium / 50 Hard).
   - Adds the difficulty plan "exact" for 9×9 Sudoku sets (set.exact = {easy, medium, hard}).
   - Generates the whole set in a Web Worker with graded-core.js, then keeps the puzzles in the project
     (project.data.puzzles.graded) so Save JSON → Open → Make PDF gives the very same book.
   - Plugs into Puzzle Creator only through CBBP.bookHooks and by adding a card after the page mounts. */
(function (root) {
  const NS = (root.CBBP = root.CBBP || {}), B = NS.book, H = NS.bookHooks;
  if (!B || !H || typeof sudokuCoreFactory !== "function") { console.warn("Graded Sudoku: Puzzle Creator not ready"); return; }
  const core = sudokuCoreFactory();
  const LV = ["easy", "medium", "hard"];
  if (!B.PLANS.some((p) => p[0] === "exact")) B.PLANS.push(["exact", "Exact counts, graded by technique (Easy / Medium / Hard)"]);
  let memo = {};   // standalone page (no project): key -> list
  let store = null; // project.data.puzzles when inside the shell
  NS.graded = { core, last: null };

  const isExact = (s) => s && s.type === "sudoku" && s.plan === "exact" && (+s.params.size || 9) === 9;
  const countsOf = (s) => { const e = s.exact || {}; return { easy: Math.max(0, e.easy == null ? 50 : e.easy | 0), medium: Math.max(0, e.medium == null ? 50 : e.medium | 0), hard: Math.max(0, e.hard == null ? 50 : e.hard | 0) }; };
  const keyOf = (cfg, s, si) => { const c = countsOf(s); return [cfg.seed, si, c.easy, c.medium, c.hard].join("|"); };
  const isPreview = (cfg) => /\|preview/.test(String(cfg.seed));
  function cached(key) { const m = store && store.graded && store.graded[key]; return m || memo[key] || null; }
  function remember(key, list) {
    if (store) { store.graded = {}; store.graded[key] = list; } // keep only the current set (small project files)
    else { memo = {}; memo[key] = list; }
  }

  /* difficulty for puzzle i of an exact set: Easy first, then Medium, then Hard */
  H.planDiff.push((s, i) => {
    if (!isExact(s)) return null;
    const c = countsOf(s);
    return i < c.easy ? "easy" : i < c.easy + c.medium ? "medium" : "hard";
  });

  /* Worker made from the engine's own source (file:// safe) */
  function runWorker(opts, onProgress) {
    const src = sudokuCoreFactory.toString() + "\nconst C=sudokuCoreFactory();onmessage=e=>{try{const r=C.generateBook(e.data,p=>{if(p.done%5===0||p.done===p.total)postMessage({progress:p})});const v=C.verifyBook(r.puzzles);postMessage({done:r,verify:v})}catch(err){postMessage({error:String(err&&err.message||err)})}};";
    return new Promise((resolve, reject) => {
      let w;
      try { w = new Worker(URL.createObjectURL(new Blob([src], { type: "text/javascript" }))); }
      catch (e) { // no workers: run on the page
        try { const r = core.generateBook(opts, onProgress); return resolve({ done: r, verify: core.verifyBook(r.puzzles) }); } catch (er) { return reject(er); }
      }
      w.onmessage = (e) => {
        if (e.data.progress) { if (onProgress) onProgress(e.data.progress); return; }
        w.terminate(); if (e.data.error) reject(new Error(e.data.error)); else resolve(e.data);
      };
      w.onerror = (e) => { w.terminate(); reject(new Error(e.message || "Worker failed")); };
      w.postMessage(opts);
    });
  }

  async function ensureSet(cfg, s, si, onProgress) {
    const key = keyOf(cfg, s, si); if (cached(key)) return cached(key);
    const c = countsOf(s), t0 = Date.now();
    const r = await runWorker({ easy: c.easy, medium: c.medium, hard: c.hard, seed: "cbb|" + key }, (p) => onProgress && onProgress(p.done, p.total, "Grading Sudoku " + p.done + " of " + p.total));
    if (!r.verify.ok) throw new Error("Graded Sudoku check failed: " + r.verify.problems.slice(0, 3).join("; "));
    const list = r.done.puzzles.map((z) => ({ l: z.level, p: z.puzzle, s: z.solution, t: z.techniques }));
    remember(key, list);
    NS.graded.last = { key, ms: Date.now() - t0, counts: c, verify: r.verify, rejectedDup: r.done.rejectedDup };
    return list;
  }
  NS.graded.ensureSet = ensureSet;

  H.beforeBuild.push(async (cfg, onProgress, cancel) => {
    if (isPreview(cfg)) return;   // preview samples use the quick generator
    for (let si = 0; si < cfg.sets.length; si++) if (isExact(cfg.sets[si])) await ensureSet(cfg, cfg.sets[si], si, onProgress);
  });

  const TECHNAME = core.TECH || {};
  H.prePuzzle.push((cfg, sp, set) => {
    if (!isExact(set) || isPreview(cfg)) return null;
    const list = cached(keyOf(cfg, set, sp.setIndex)); if (!list || !list[sp.idx]) return null;
    const z = list[sp.idx], lvl = LV[z.l - 1];
    const givens = z.p.split("").map((ch) => (ch === "0" ? -1 : +ch - 1)), solution = z.s.split("").map((ch) => +ch - 1);
    const hardestKey = (z.t || [])[z.t.length - 1];
    const hardest = (TECHNAME[hardestKey] && (TECHNAME[hardestKey].name || TECHNAME[hardestKey])) || hardestKey || "Singles";
    return { type: "sudoku", seed: sp.seed, params: set.params, diff: lvl, n: 9, givens, solution, clues: givens.filter((g) => g >= 0).length,
      grade: { hardest: String(hardest), techniques: z.t }, achieved: lvl, label: lvl, graded: z.l };
  });

  /* ---------- the card inside Puzzle Creator ---------- */
  const origMount = NS.ui.mount;
  NS.ui.mount = function (container, ctx) {
    origMount(container, ctx);
    const project = ctx && ctx.project, api = ctx && ctx.api;
    store = project && api ? api.moduleData("puzzles") : null;
    const root = container.querySelector(".pz"), first = root && root.querySelector(".pz-left .pz-card");
    if (!first) return;
    const card = document.createElement("div"); card.className = "pz-card pz-graded"; card.id = "pz_gradedCard";
    card.innerHTML = `<h2><span class="pz-num">★</span> Graded Sudoku: exact counts</h2>
      <p class="pz-hint">For 9×9 Sudoku. Each puzzle is graded by the techniques a person needs: <b>Easy</b> = singles only (36–40 clues), <b>Medium</b> = pairs/triples and locked candidates, <b>Hard</b> = X-Wing, XY-Wing, Swordfish. Every puzzle has one solution and no two are the same, even turned or mirrored.</p>
      <label class="pz-check"><input type="checkbox" id="pz_gOn"> Use exact counts for the selected Sudoku set</label>
      <div class="pz-grid2" id="pz_gCounts">
        <label>Easy <input id="pz_gE" type="number" min="0" max="300"></label>
        <label>Medium <input id="pz_gM" type="number" min="0" max="300"></label>
        <label>Hard <input id="pz_gH" type="number" min="0" max="300"></label>
        <label>&nbsp;<button class="pz-btn pz-ghost" id="pz_gGen" type="button">Generate now</button></label>
      </div>
      <p class="pz-hint" id="pz_gStatus"></p>`;
    first.after(card);
    const $ = (id) => card.querySelector("#pz_" + id);
    const L = () => NS.ui.live;
    function curSet() { const l = L(); if (!l || !l.cfg) return null; return { c: l.cfg, s: l.cfg.sets[l.sel] || l.cfg.sets[0], si: l.sel }; }
    function sync() {
      const cs = curSet(); if (!cs) return;
      if (card.dataset.err) { $("gStatus").textContent = card.dataset.err; delete card.dataset.err; return; }
      if ($("gGen").disabled) return;
      const ok = cs.s.type === "sudoku" && (+cs.s.params.size || 9) === 9;
      card.hidden = !ok;
      card.style.display = ok ? "" : "none";
      card.style.opacity = 1; $("gOn").disabled = !ok;
      $("gOn").checked = ok && cs.s.plan === "exact"; const c = countsOf(cs.s);
      if (!card.contains(document.activeElement)) { $("gE").value = c.easy; $("gM").value = c.medium; $("gH").value = c.hard; }
      const got = cached(keyOf(cs.c, cs.s, cs.si));
      const last = NS.graded.last && NS.graded.last.key === keyOf(cs.c, cs.s, cs.si) ? NS.graded.last : null;
      $("gStatus").innerHTML = !ok ? "Pick a 9×9 Sudoku set to use exact counts." : cs.s.plan !== "exact" ? "Off: this set uses the Difficulty menu above." :
        got ? `✅ ${got.length} graded puzzles ready (${c.easy} Easy · ${c.medium} Medium · ${c.hard} Hard), all unique, no duplicates.` + (last ? ` ⏱ Generated in ${(last.ms / 1000).toFixed(1)} s` : " Saved with this book.") :
        "They'll be made when you press <b>Make my interior PDF</b> (or press Generate now).";
    }
    function apply(on) {
      const cs = curSet(); if (!cs) return;
      if (on) {
        const c = { easy: Math.max(0, $("gE").value | 0), medium: Math.max(0, $("gM").value | 0), hard: Math.max(0, $("gH").value | 0) };
        if (c.easy + c.medium + c.hard < 1) c.easy = 1;
        cs.s.exact = c; cs.s.plan = "exact"; cs.s.count = Math.min(500, c.easy + c.medium + c.hard);
      } else if (cs.s.plan === "exact") cs.s.plan = "ramp";
      L().refresh(); L().changed(false);
    }
    $("gOn").onchange = (e) => { apply(e.target.checked); setTimeout(sync, 50); };
    ["gE", "gM", "gH"].forEach((k) => ($(k).onchange = () => { if ($("gOn").checked) apply(true); setTimeout(sync, 50); }));
    $("gGen").onclick = async () => {
      const cs = curSet(); if (!cs || cs.s.plan !== "exact") { (api ? api.toast : alert)("Tick 'Use exact counts' first."); return; }
      $("gGen").disabled = true;
      try { await ensureSet(cs.c, cs.s, cs.si, (i, n, txt) => ($("gStatus").textContent = txt + "…")); if (api) api.changed(); }
      catch (e) { card.dataset.err = "Oops: " + e.message; }
      finally { $("gGen").disabled = false; sync(); }
    };
    const iv = setInterval(() => { if (!document.body.contains(card)) return clearInterval(iv); sync(); }, 1200);
    root.addEventListener("click", () => setTimeout(sync, 0));
    root.addEventListener("change", () => setTimeout(sync, 0));
    sync();
  };
})(typeof window !== "undefined" ? window : globalThis);
