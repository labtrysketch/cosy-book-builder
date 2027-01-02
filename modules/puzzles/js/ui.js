/* Cosy Puzzle Creator — the page you click around in.
   NS.ui.mount(container, { project, api })  works inside the Cosy Book Builder shell (state saved in the project file)
   and on its own (index.html; state saved in this browser). */
(function () {
  const NS = window.CBBP, B = NS.book;
  const STORE = "cbb-puzzles-cfg-v1";
  const TYPE_ORDER = ["sudoku", "wordsearch", "maze", "crossword", "scramble", "cryptogram", "kakuro"];
  const SOLS = [1, 2, 3, 4, 6, 8, 9, 12, 16];
  let current = null;

  const TEMPLATE = `
<div class="pz pz-view">
 <div class="pz-wrap">
  <section class="pz-left">
    <div class="pz-card">
      <h2><span class="pz-num">1</span> Pick your puzzles</h2>
      <p class="pz-hint">A book can hold one kind of puzzle, or a mix. Click a puzzle set to change it.</p>
      <div id="pz_setList" class="pz-setlist"></div>
      <button class="pz-btn pz-ghost" id="pz_addSet" type="button">+ Add another kind of puzzle</button>
      <hr>
      <label class="pz-lbl">Puzzle type for the selected set</label>
      <div id="pz_typeTiles" class="pz-tiles"></div>
      <p id="pz_typeBlurb" class="pz-hint"></p>
      <div id="pz_typeFields"></div>
      <div class="pz-grid2">
        <label>How many puzzles <input id="pz_fCount" type="number" min="1" max="500" step="1"></label>
        <label>Difficulty <select id="pz_fPlan"></select></label>
        <label>Puzzles per page <select id="pz_fPerPage"><option value="1">1 (big)</option><option value="2">2</option><option value="4">4 (small)</option></select></label>
        <label>Answers per page <select id="pz_fSolPer"></select></label>
      </div>
      <button class="pz-btn pz-link" id="pz_removeSet" type="button">Remove this puzzle set</button>
    </div>

    <div class="pz-card">
      <h2><span class="pz-num">2</span> Book size &amp; look</h2>
      <div class="pz-grid2">
        <label class="pz-wide">Book title <input id="pz_cTitle" type="text" maxlength="80"></label>
        <label class="pz-wide">Subtitle <input id="pz_cSubtitle" type="text" maxlength="100"></label>
        <label class="pz-wide">Author / pen name <input id="pz_cAuthor" type="text" maxlength="60" placeholder="optional"></label>
        <label>Trim size <select id="pz_cTrim"></select></label>
        <label>Bleed <select id="pz_cBleed"><option value="0">No bleed (simplest)</option><option value="1">0.125 in bleed</option></select></label>
        <label>Outer margin <select id="pz_cOuter"><option value="0.375">0.375 in (tight)</option><option value="0.5">0.5 in</option><option value="0.625">0.625 in (roomy)</option><option value="0.75">0.75 in</option></select></label>
        <label>Extra gutter <select id="pz_cGutter"><option value="0">KDP minimum only</option><option value="0.125">+0.125 in</option><option value="0.25">+0.25 in (comfy)</option><option value="0.375">+0.375 in</option></select></label>
        <label>Font <select id="pz_cFont"></select></label>
        <label>Colours <select id="pz_cPalette"></select></label>
        <label class="pz-check pz-wide"><input id="pz_cAnswers" type="checkbox"> Put an answer key at the back</label>
      </div>
      <div class="pz-seedrow">
        <label>Book code (same code = same puzzles) <input id="pz_cSeed" type="text"></label>
        <button class="pz-btn pz-ghost" id="pz_shuffleSeed" type="button" title="New random puzzles">🎲 New puzzles</button>
      </div>
      <details><summary>Thank-you page message</summary><textarea id="pz_cClosing" rows="3"></textarea></details>
    </div>

    <div class="pz-card">
      <h2><span class="pz-num">3</span> Make my PDF</h2>
      <div id="pz_summary" class="pz-summary"></div>
      <ul id="pz_warnings" class="pz-warnings"></ul>
      <button class="pz-btn pz-big" id="pz_makePdf" type="button">Make my interior PDF</button>
      <div class="pz-bar" id="pz_barWrap" hidden><div id="pz_bar"></div></div>
      <p id="pz_progressText" class="pz-hint"></p>
      <div id="pz_result" class="pz-result" hidden></div>
    </div>
  </section>

  <section class="pz-right">
    <div class="pz-card pz-sticky">
      <div class="pz-prevhead">
        <h2>Preview</h2>
        <div class="pz-prevbtns">
          <button class="pz-btn pz-mini" id="pz_pPrev" type="button">‹</button>
          <select id="pz_pSel"></select>
          <button class="pz-btn pz-mini" id="pz_pNext" type="button">›</button>
        </div>
      </div>
      <div class="pz-prevhead" style="margin-top:8px">
        <label style="display:flex;gap:8px;align-items:center">Sample level
          <select id="pz_pLevel" style="width:auto;margin:0;padding:5px 10px"><option value="easy">Easy</option><option value="medium" selected>Medium</option><option value="hard">Hard</option><option value="expert">Expert</option></select></label>
        <button class="pz-btn pz-mini pz-ghost" id="pz_pShuffle" type="button" title="Show a different sample">🎲 Another sample</button>
      </div>
      <div class="pz-stage" id="pz_stage"><canvas id="pz_pageCanvas"></canvas><div class="pz-busy" id="pz_busy" hidden>Making a sample…</div></div>
      <label class="pz-check"><input id="pz_pGuides" type="checkbox"> Show safe-area guides</label>
      <p class="pz-hint" id="pz_previewNote"></p>
      <div class="pz-export">
        <button class="pz-btn pz-ghost" id="pz_exportPng" type="button">Save this page as PNG</button>
        <button class="pz-btn pz-ghost" id="pz_exportPdf" type="button">Save this page as a 1-page PDF</button>
      </div>
    </div>
  </section>
 </div>
 <div class="pz-toast" id="pz_toast"></div>
</div>`;

  function mount(container, ctx) {
    unmount();
    ctx = ctx || {};
    container.innerHTML = TEMPLATE;
    const root = container.querySelector(".pz");
    const $ = (id) => root.querySelector("#pz_" + id);
    const project = ctx.project, api = ctx.api;
    const inShell = !!(project && api);

    let cfg = loadCfg();
    let sel = 0, previewSalt = 0, previewBook = null, previewTotal = 24, previewIdx = -1, token = 0, timer = null, alive = true;
    const sampleLevel = () => $("pLevel").value;

    function fresh() {
      const c = B.defaultConfig();
      if (inShell) { c.trimId = B.trimById(project.trimId).id === project.trimId ? project.trimId : c.trimId; c.bleed = !!project.bleed; if (project.name && project.name !== "Untitled book") c.title = project.name; }
      return c;
    }
    function sanitize(c) {
      if (!c || !Array.isArray(c.sets) || !c.sets.length || !c.sets.every((s) => NS.types[s.type])) return null;
      const d = B.defaultConfig();
      c.sets.forEach((s) => { s.params = Object.assign(B.defaultParams(s.type), s.params || {}); s.perPage = [1, 2, 4].includes(+s.perPage) ? +s.perPage : 1; s.solPerPage = +s.solPerPage || 6; s.count = Math.max(1, Math.min(500, +s.count || 10)); s.plan = s.plan || "ramp"; });
      return Object.assign(d, c);
    }
    function loadCfg() {
      let c = null;
      try { c = inShell ? api.moduleData("puzzles").cfg : JSON.parse(localStorage.getItem(STORE) || "null"); } catch (e) {}
      c = sanitize(c) || fresh();
      if (inShell && B.trimById(project.trimId).id === project.trimId) { c.trimId = project.trimId; c.bleed = !!project.bleed; }
      return c;
    }
    function save() {
      try {
        if (inShell) {
          const md = api.moduleData("puzzles"); md.cfg = JSON.parse(JSON.stringify(cfg)); md.pageCount = B.estimatePages(cfg);
          if (KDP_HAS(cfg.trimId)) { project.trimId = cfg.trimId; project.bleed = !!cfg.bleed; }
          api.changed();
        } else localStorage.setItem(STORE, JSON.stringify(cfg));
      } catch (e) {}
    }
    function KDP_HAS(id) { try { return window.CBB && CBB.KDP && CBB.KDP.trimById(id).id === id; } catch (e) { return false; } }
    function toast(msg) { if (inShell && api.toast) return api.toast(msg); const t = $("toast"); t.textContent = msg; t.classList.add("pz-show"); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove("pz-show"), 2600); }
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const set = () => cfg.sets[sel];
  /* ---------- step 1 ---------- */
  function applyRecommended(s) {
    const r = NS.types[s.type].recommended(s.params);
    s.perPage = r.perPage; s.solPerPage = r.solPerPage;
  }
  function renderSets() {
    $("setList").innerHTML = cfg.sets.map((s, i) => {
      const t = NS.types[s.type];
      return `<div class="pz-setcard ${i === sel ? "pz-sel" : ""}" data-i="${i}"><span>${t.icon}</span><span>${esc(t.label)}</span><small>${s.count} puzzles · ${s.perPage}/page</small></div>`;
    }).join("");
    $("setList").querySelectorAll(".pz-setcard").forEach((el) => el.onclick = () => { sel = +el.dataset.i; renderStep1(); });
    $("removeSet").style.display = cfg.sets.length > 1 ? "" : "none";
  }
  function renderTiles() {
    $("typeTiles").innerHTML = TYPE_ORDER.map((id) => { const t = NS.types[id]; return `<button type="button" class="pz-tile ${set().type === id ? "pz-sel" : ""}" data-t="${id}"><span class="pz-em">${t.icon}</span>${esc(t.label)}</button>`; }).join("");
    $("typeTiles").querySelectorAll(".pz-tile").forEach((el) => el.onclick = () => {
      const s = set(); if (s.type === el.dataset.t) return;
      s.byType = s.byType || {};
      s.byType[s.type] = { params: JSON.parse(JSON.stringify(s.params || {})), count: s.count, plan: s.plan, perPage: s.perPage, solPerPage: s.solPerPage, exact: s.exact ? JSON.parse(JSON.stringify(s.exact)) : null };
      const next = el.dataset.t, saved = s.byType[next];
      s.type = next;
      if (saved) {
        s.params = Object.assign(B.defaultParams(next), JSON.parse(JSON.stringify(saved.params || {})));
        s.count = saved.count; s.plan = saved.plan; s.perPage = saved.perPage; s.solPerPage = saved.solPerPage;
        if (saved.exact) s.exact = JSON.parse(JSON.stringify(saved.exact)); else delete s.exact;
      } else {
        s.params = B.defaultParams(next); applyRecommended(s);
        if (s.plan === "exact") s.plan = "ramp";
      }
      if (!NS.types[s.type].difficulties.includes(s.plan) && !["ramp", "ramp4", "mix", "exact"].includes(s.plan)) s.plan = "ramp";
      if (s.plan === "exact" && !(s.type === "sudoku" && (+s.params.size || 9) === 9)) s.plan = "ramp";
      if (cfg.sets.length === 1) autoTitle();
      changed(true);
    });
    $("typeBlurb").textContent = NS.types[set().type].blurb;
  }
  function autoTitle() {
    const t = NS.types[set().type];
    const n = set().count;
    if (/^Cosy .*$/.test(cfg.title) || !cfg.title) { cfg.title = `Cosy ${t.label} Puzzles`; cfg.subtitle = `${n} relaxing puzzles with solutions`; syncStep2(); }
  }
  function fieldEl(f, s) {
    const wrap = document.createElement("div"); wrap.className = "pz-field";
    const val = s.params[f.key];
    const upd = (v) => { s.params[f.key] = v; if (s.type === "sudoku" && (f.key === "size" || f.key === "largePrint")) { applyRecommended(s); renderSets(); syncFixed(); } changed(false); };
    if (f.type === "select") {
      wrap.innerHTML = `<label>${esc(f.label)}<select>${f.options.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(val) ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label>`;
      wrap.querySelector("select").onchange = (e) => { const o = f.options.find(([v]) => String(v) === e.target.value); upd(o ? o[0] : e.target.value); };
    } else if (f.type === "check") {
      wrap.innerHTML = `<label class="pz-check"><input type="checkbox" ${val ? "checked" : ""}> ${esc(f.label)}</label>`;
      wrap.querySelector("input").onchange = (e) => upd(e.target.checked);
    } else if (f.type === "textarea") {
      wrap.innerHTML = `<label>${esc(f.label)}<textarea rows="4">${esc(val || "")}</textarea></label>`;
      wrap.querySelector("textarea").oninput = (e) => upd(e.target.value);
    } else if (f.type === "wordlist") {
      wrap.innerHTML = `<label>${esc(f.label)}<textarea rows="5">${esc(val || "")}</textarea></label>
        <div class="pz-upload"><button type="button" class="pz-btn pz-ghost pz-mini" data-up>Upload a .txt or .csv</button>
        <input type="file" accept=".txt,.csv,text/plain,text/csv" hidden>
        <span class="pz-hint pz-wcount"></span></div>`;
      const ta = wrap.querySelector("textarea");
      const countEl = wrap.querySelector(".pz-wcount");
      const recount = (text) => {
        const n = (NS.types.wordsearch.parseWords(text) || []).length;
        countEl.textContent = n ? (n + " word" + (n === 1 ? "" : "s") + (n >= 15 ? " · will use a 20×20 grid, all 8 directions (unless you change the options below)" : "")) : "";
      };
      recount(val || "");
      ta.oninput = (e) => { recount(e.target.value); upd(e.target.value); };
      wrap.querySelector("[data-up]").onclick = () => wrap.querySelector("input[type=file]").click();
      wrap.querySelector("input[type=file]").onchange = (e) => {
        const file = e.target.files && e.target.files[0]; if (!file) return;
        const reader = new FileReader();
        reader.onload = () => { const text = String(reader.result || "").replace(/^\uFEFF/, ""); ta.value = text; recount(text); upd(text); };
        reader.readAsText(file);
      };
    } else if (f.type === "text") {
      wrap.innerHTML = `<label>${esc(f.label)}<input type="text" value="${esc(val || "")}"></label>`;
      wrap.querySelector("input").oninput = (e) => upd(e.target.value);
    } else if (f.type === "themes" || f.type === "cwthemes") {
      const list = f.type === "themes" ? NS.themes : NS.cwThemes;
      wrap.innerHTML = `<label>${esc(f.label)}</label><div class="pz-themes">${list.map((t) => `<label><input type="checkbox" value="${t.id}" ${val.includes(t.id) ? "checked" : ""}> ${t.emoji} ${esc(t.name)}</label>`).join("")}</div>
        <div class="pz-minilinks"><button type="button" data-a="all">Select all</button><button type="button" data-a="none">Clear</button></div>`;
      const read = () => Array.from(wrap.querySelectorAll("input:checked")).map((i) => i.value);
      wrap.querySelectorAll("input").forEach((i) => (i.onchange = () => upd(read())));
      wrap.querySelectorAll("button").forEach((b) => (b.onclick = () => { wrap.querySelectorAll("input").forEach((i) => (i.checked = b.dataset.a === "all")); upd(read()); }));
    }
    return wrap;
  }
  function renderFields() {
    const s = set(), box = $("typeFields"); box.innerHTML = "";
    NS.types[s.type].fields.forEach((f) => box.appendChild(fieldEl(f, s)));
  }
  function syncFixed() {
    const s = set();
    $("fCount").value = s.count; $("fPerPage").value = String(s.perPage);
    const gradedOk = s.type === "sudoku" && (+(s.params && s.params.size) || 9) === 9;
    $("fPlan").innerHTML = B.PLANS.filter(([v]) => v !== "exact" || gradedOk).map(([v, l]) => `<option value="${v}" ${v === s.plan ? "selected" : ""}>${esc(l)}</option>`).join("");
    $("fSolPer").innerHTML = SOLS.map((n) => `<option value="${n}" ${n === s.solPerPage ? "selected" : ""}>${n}</option>`).join("");
  }
  function renderStep1() { renderSets(); renderTiles(); renderFields(); syncFixed(); renderSummary(); schedulePreview(); }

  /* ---------- step 2 ---------- */
  function initStep2() {
    $("cTrim").innerHTML = B.TRIMS.map((t) => `<option value="${t.id}">${t.label}${t.id === "8.5x11" ? " (big, 1-2 puzzles/page)" : t.id === "6x9" ? " (most popular)" : ""}</option>`).join("");
    $("cFont").innerHTML = Object.entries(NS.fontSets).map(([k, v]) => `<option value="${k}">${esc(v.label)}</option>`).join("");
    $("cPalette").innerHTML = Object.entries(NS.palettes).map(([k, v]) => `<option value="${k}">${esc(v.name)}</option>`).join("");
    const bind = (id, key, conv) => { $(id).oninput = $(id).onchange = (e) => { cfg[key] = conv ? conv(e.target.value) : e.target.value; changed(false); }; };
    bind("cTitle", "title"); bind("cSubtitle", "subtitle"); bind("cAuthor", "author"); bind("cTrim", "trimId");
    bind("cBleed", "bleed", (v) => v === "1"); bind("cOuter", "outer", Number); bind("cGutter", "gutterExtra", Number);
    bind("cFont", "fontSet"); bind("cPalette", "palette"); bind("cSeed", "seed"); bind("cClosing", "closing");
    $("cAnswers").onchange = (e) => { cfg.answerKey = e.target.checked; changed(false); };
    $("shuffleSeed").onclick = () => { cfg.seed = "cosy-" + Math.floor(1000 + Math.random() * 9000); $("cSeed").value = cfg.seed; changed(false); toast("New puzzles!"); };
    $("addSet").onclick = () => {
      const used = cfg.sets.map((s) => s.type), type = TYPE_ORDER.find((t) => !used.includes(t)) || "wordsearch";
      const s = { type, params: B.defaultParams(type), count: 20, plan: "ramp", perPage: 1, solPerPage: 6 }; applyRecommended(s);
      cfg.sets.push(s); sel = cfg.sets.length - 1; changed(true);
    };
    $("removeSet").onclick = () => { if (cfg.sets.length < 2) return; cfg.sets.splice(sel, 1); sel = Math.max(0, sel - 1); changed(true); };
    $("fCount").oninput = (e) => { set().count = Math.max(1, Math.min(500, +e.target.value || 1)); renderSets(); changed(false); };
    $("fPlan").onchange = (e) => { set().plan = e.target.value; changed(false); };
    $("fPerPage").onchange = (e) => { set().perPage = +e.target.value; renderSets(); changed(false); };
    $("fSolPer").onchange = (e) => { set().solPerPage = +e.target.value; changed(false); };
    $("pGuides").onchange = () => drawPreview();
    $("pLevel").onchange = () => schedulePreview(0);
    $("pPrev").onclick = () => stepPreview(-1); $("pNext").onclick = () => stepPreview(1);
    $("pSel").onchange = (e) => { previewIdx = +e.target.value; drawPreview(); };
    $("pShuffle").onclick = () => { previewSalt++; schedulePreview(0); };
    $("makePdf").onclick = makePdf;
    $("exportPng").onclick = () => exportPage("png");
    $("exportPdf").onclick = () => exportPage("pdf");
  }
  function syncStep2() {
    $("cTitle").value = cfg.title; $("cSubtitle").value = cfg.subtitle; $("cAuthor").value = cfg.author || "";
    $("cTrim").value = cfg.trimId; $("cBleed").value = cfg.bleed ? "1" : "0"; $("cOuter").value = String(cfg.outer); $("cGutter").value = String(cfg.gutterExtra);
    $("cFont").value = cfg.fontSet; $("cPalette").value = cfg.palette; $("cSeed").value = cfg.seed; $("cAnswers").checked = !!cfg.answerKey; $("cClosing").value = cfg.closing || "";
  }

  /* ---------- summary ---------- */
  function renderSummary() {
    const total = cfg.sets.reduce((a, s) => a + s.count, 0), pages = B.estimatePages(cfg), sh = B.sheetFor(cfg);
    $("summary").innerHTML = `<b>${total}</b> puzzle${total === 1 ? "" : "s"} · about <b>${pages}</b> pages · ${B.trimById(cfg.trimId).label}${cfg.bleed ? " + bleed" : ""} (PDF page ${sh.w.toFixed(3).replace(/\.?0+$/, "")} × ${sh.h.toFixed(3).replace(/\.?0+$/, "")} in)`;
    const w = B.planWarnings(cfg);
    $("warnings").innerHTML = w.map((x) => `<li class="${/over KDP/.test(x) ? "pz-bad" : ""}">${esc(x)}</li>`).join("");
  }

  /* ---------- preview ---------- */
  function previewCfg() {
    const c = JSON.parse(JSON.stringify(cfg));
    c.seed = cfg.seed + "|preview" + previewSalt;
    c.sets.forEach((s) => { s.count = Math.max(1, Math.min(s.count, Math.max(2, s.perPage))); s.plan = sampleLevel(); });
    c.answerKey = true;
    return c;
  }
  function schedulePreview(delay) {
    if ($("busy")) $("busy").hidden = false;
    clearTimeout(timer);
    timer = setTimeout(buildPreview, delay == null ? 450 : delay);
  }
  async function buildPreview() {
    const my = ++token; $("busy").hidden = false;
    try {
      const pc = previewCfg();
      await NS.registerCanvasFonts(pc.fontSet);
      const book = await B.buildBook(pc, null, { get cancelled() { return my !== token; } });
      if (my !== token || !alive) return;
      previewBook = book; previewTotal = B.estimatePages(cfg);
      const idxs = book.pages.map((p, i) => i).filter((i) => book.pages[i].kind !== "notes");
      previewBook.idxs = idxs;
      $("pSel").innerHTML = idxs.map((i, k) => { const p = book.pages[i]; const lab = p.kind === "title" ? "Title page" : p.kind === "howto" ? "How to play" : p.kind === "puzzles" ? "Puzzle page · #" + p.puzzles.join(", #") : p.kind === "divider" ? "Answer key divider" : p.kind === "solutions" ? "Answers · #" + p.puzzles.join(", #") : "Thank-you page"; return `<option value="${k}">${esc(lab)}</option>`; }).join("");
      const firstPuzzle = idxs.findIndex((i) => book.pages[i].kind === "puzzles");
      if (previewIdx >= idxs.length || previewIdx < 0) previewIdx = Math.max(0, firstPuzzle);
      $("pSel").value = String(previewIdx);
      drawPreview();
      const bad = book.checks.bad.length;
      $("previewNote").textContent = `Sample only (${sampleLevel()} level). Puzzles in the sample: ${book.checks.ok}/${book.checks.total} checked OK.` + (bad ? " Something looked off, press 🎲." : "");
    } catch (e) {
      if (my === token && e.message !== "cancelled") { $("previewNote").textContent = "Couldn't make a sample: " + e.message; console.error(e); }
    } finally { if (my === token) $("busy").hidden = true; }
  }
  function stepPreview(d) {
    if (!previewBook) return; const n = previewBook.idxs.length;
    previewIdx = (previewIdx + d + n) % n; $("pSel").value = String(previewIdx); drawPreview();
  }
  function drawPreview() {
    if (!previewBook) return;
    const pc = previewBook.cfg, idx = previewBook.idxs[previewIdx]; if (idx == null) return;
    const sh = B.sheetFor(pc), cv = $("pageCanvas");
    const stageW = Math.min(($("stage").clientWidth || 640) - 36, 760), dpr = window.devicePixelRatio || 1;
    const maxH = Math.max(420, window.innerHeight - 300);
    const cssW = Math.max(240, Math.min(stageW, (maxH * sh.w) / sh.h)), px = Math.round(cssW * dpr), scale = px / sh.w;
    cv.width = px; cv.height = Math.round(sh.h * scale); cv.style.width = cssW + "px"; cv.style.height = (cssW * sh.h) / sh.w + "px";
    const ctx = cv.getContext("2d"); ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, sh.w, sh.h);
    const P = NS.canvasPainter(ctx, scale, NS.fontSets[pc.fontSet] || NS.fontSets.fredoka);
    const g = B.renderPage(P, pc, previewBook.pages, idx, previewTotal);
    if ($("pGuides").checked) {
      ctx.save(); ctx.lineWidth = 1 / scale; ctx.setLineDash([4 / scale, 3 / scale]);
      ctx.strokeStyle = "rgba(31,95,201,.8)"; ctx.strokeRect(g.content.x, g.content.y, g.content.w, g.content.h);
      if (pc.bleed) { ctx.strokeStyle = "rgba(200,40,70,.8)"; ctx.strokeRect(g.trim.x, g.trim.y, g.trim.w, g.trim.h); }
      ctx.restore();
    }
  }

  function downloadBlob(blob, name) {
    const url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
  async function exportPage(kind) {
    if (!previewBook) { toast("Wait for the preview to finish, then try again."); return; }
    const pc = previewBook.cfg, idx = previewBook.idxs[previewIdx]; if (idx == null) return;
    const sh = B.sheetFor(pc), page = previewBook.pages[idx];
    const slug = ((cfg.title || "puzzle") + "-" + (page.kind || "page") + (page.puzzles ? "-" + page.puzzles.join("-") : "")).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    try {
      if (kind === "png") {
        await NS.registerCanvasFonts(pc.fontSet);
        const dpi = 150, cv = document.createElement("canvas");
        cv.width = Math.round(sh.w * dpi); cv.height = Math.round(sh.h * dpi);
        const ctx = cv.getContext("2d"); ctx.setTransform(dpi, 0, 0, dpi, 0, 0);
        ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, sh.w, sh.h);
        const P = NS.canvasPainter(ctx, dpi, NS.fontSets[pc.fontSet] || NS.fontSets.fredoka);
        B.renderPage(P, pc, previewBook.pages, idx, previewTotal);
        await new Promise((res, rej) => cv.toBlob((b) => { if (!b) return rej(new Error("Couldn't make the PNG")); downloadBlob(b, slug + ".png"); res(); }, "image/png"));
        toast("PNG saved.");
      } else {
        if (!(window.jspdf && window.jspdf.jsPDF)) { toast("The PDF library didn't load. Refresh and try again."); return; }
        const JS = window.jspdf.jsPDF;
        const doc = new JS({ unit: "in", format: [sh.w, sh.h], orientation: sh.w > sh.h ? "landscape" : "portrait", compress: true, putOnlyUsedFonts: true });
        const { fs, names } = await NS.registerPdfFonts(doc, pc.fontSet);
        const P = NS.pdfPainter(doc, fs, names);
        B.renderPage(P, pc, previewBook.pages, idx, previewTotal);
        downloadBlob(doc.output("blob"), slug + ".pdf");
        toast("1-page PDF saved.");
      }
    } catch (e) { toast("Couldn't export: " + e.message); console.error(e); }
  }

  /* ---------- make the PDF ---------- */
  async function makePdf() {
    const btn = $("makePdf"), bar = $("bar"), res = $("result");
    if (!(window.jspdf && window.jspdf.jsPDF)) { toast("The PDF library didn't load. Refresh the page and try again."); return; }
    btn.disabled = true; $("barWrap").hidden = false; bar.style.width = "0%"; res.hidden = true; res.className = "pz-result";
    $("progressText").textContent = "Starting the interior PDF…";
    if (NS.yieldToBrowser) await NS.yieldToBrowser();
    const t0 = Date.now();
    const prog = (i, n, txt) => { bar.style.width = Math.round((i / n) * (txt.startsWith("Making") || txt === "Puzzles done" ? 55 : 45) + (txt.startsWith("Making") || txt === "Puzzles done" ? 0 : 55)) + "%"; $("progressText").textContent = txt; };
    try {
      const book = await B.buildBook(cfg, prog);
      const doc = await B.buildPdf(book, window.jspdf.jsPDF, prog);
      const name = (cfg.title || "puzzle-book").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-interior-" + cfg.trimId + (cfg.bleed ? "-bleed" : "") + ".pdf";
      const blob = doc.output("blob"), url = URL.createObjectURL(blob);
      const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      bar.style.width = "100%"; $("progressText").textContent = "";
      const sh = B.sheetFor(cfg), c = book.checks;
      res.hidden = false;
      res.innerHTML = `<b>Your PDF is ready!</b> ${book.pages.length} pages, ${(blob.size / 1048576).toFixed(1)} MB, ⏱ Generated in ${((Date.now() - t0) / 1000).toFixed(1)} s.<br>
        ✅ ${c.ok} of ${c.total} puzzles passed their checks (unique solution / one route / every word found once).${c.bad.length ? "<br>⚠️ " + c.bad.length + " need a look: " + esc(c.bad.slice(0, 3).map((b) => "#" + b.number + " " + b.msg).join("; ")) : ""}<br>
        Page size ${sh.w} × ${sh.h} in. <a href="${url}" download="${esc(name)}">Download again</a>`;
    } catch (e) {
      res.hidden = false; res.className = "pz-result pz-err"; res.textContent = "Oops: " + e.message; console.error(e);
    } finally { btn.disabled = false; }
  }

  function changed(full) {
    if (full) { renderSets(); renderTiles(); renderFields(); syncFixed(); }
    save(); renderSummary(); schedulePreview();
  }


    /* ---------- go ---------- */
    if (!document.fonts || !NS.registerCanvasFonts) {}
    NS.loadFontData("fredoka").then(() => NS.registerCanvasFonts("fredoka")).then(() => NS.loadFontData("nunito")).then(() => NS.registerCanvasFonts("nunito")).catch(() => {});
    /* add-on modules (graded.js) read and change the live config through this */
    NS.ui.live = { get cfg() { return cfg; }, get sel() { return sel; }, changed: (full) => changed(full), refresh: () => { syncStep2(); renderStep1(); }, root };
    initStep2(); syncStep2(); renderStep1();
    const onResize = () => { clearTimeout(window.__pzrz); window.__pzrz = setTimeout(() => alive && drawPreview(), 150); };
    window.addEventListener("resize", onResize);
    current = { destroy() { alive = false; token++; clearTimeout(timer); window.removeEventListener("resize", onResize); } };
  }
  function unmount() { if (current) { current.destroy(); current = null; } }

  NS.ui = { mount, unmount };
})();
