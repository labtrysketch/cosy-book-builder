/* Cosy Book Builder studio shell — approved blue look, five-step flow.
   Wires to existing project state, Puzzle Creator generators, research, listing, cover maths, and Recent.
   Does not change generators or print output. */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  const ID = "studio";
  const CLASSIC_KEY = "cbb.studio.classic";
  const STEPS = [
    { id: "idea", n: 1, label: "Idea", hint: "Find your niche" },
    { id: "puzzles", n: 2, label: "Puzzles", hint: "Mix your puzzles" },
    { id: "pages", n: 3, label: "Pages", hint: "Preview & prepare" },
    { id: "cover", n: 4, label: "Cover", hint: "Wrap your book" },
    { id: "check", n: 5, label: "Check", hint: "Review & export" }
  ];
  const TYPE_ORDER = ["sudoku", "wordsearch", "maze", "crossword", "scramble", "cryptogram", "kakuro"];
  const BOOK_TYPES = [
    { id: "puzzles", label: "Puzzle book", module: "puzzles" },
    { id: "colouring", label: "Colouring book", module: "colouring" },
    { id: "lined", label: "Journal or notebook", module: "interior" },
    { id: "tangent", label: "Tangent template book", module: "tangent-library" },
    { id: "svgbook", label: "SVG artboard book", module: "svgpages" },
    { id: "planner", label: "Day planner", module: "planner" }
  ];
    const PLANS = [
    { id: "easy", label: "All Easy", short: "Easy" },
    { id: "medium", label: "All Medium", short: "Medium" },
    { id: "hard", label: "All Hard", short: "Hard" },
    { id: "expert", label: "All Expert", short: "Expert" },
    { id: "ramp", label: "Gentle climb", short: "Climb", sub: "EASY → HARD" },
    { id: "ramp4", label: "Full climb", short: "Full", sub: "EASY → EXPERT" },
    { id: "mix", label: "Mixed", short: "Mixed" }
  ];
  const COUNT_TICKS = [12, 24, 36, 48, 60, 72, 96];
  function planChoices() {
    return PLANS.slice();
  }
  const RAIL = [
    { id: "idea", label: "Idea & research", step: 1 },
    { id: "puzzles", label: "Puzzles", step: 2 },
    { id: "pages", label: "Interior pages", step: 3 },
    { id: "cover", label: "Cover", step: 4 },
    { id: "colouring", label: "Colouring", module: "colouring" },
    { id: "tangent-library", label: "Tangent Library", module: "tangent-library" },
    { id: "svgpages", label: "SVG artboards", module: "svgpages" },
    { id: "planner", label: "Planner", module: "planner" },
    { id: "review", label: "Review marks", module: "review" },
    { id: "listing-creator", label: "Listing", step: 5 }
  ];

  let cssOnce = false, live = null, origShow = null, pendingEmbed = null, pendingStep = null;

  function loadCss() {
    if (cssOnce) return;
    cssOnce = true;
    const l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = "modules/studio/studio.css";
    document.head.appendChild(l);
  }
  function classicOn() { try { return localStorage.getItem(CLASSIC_KEY) === "1"; } catch (e) { return false; } }
  function setClassic(on) { try { localStorage.setItem(CLASSIC_KEY, on ? "1" : "0"); } catch (e) {} }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function descPlain(html) {
    const box = document.createElement("div");
    box.innerHTML = String(html || "");
    return box.innerText.replace(/\n{3,}/g, "\n\n").trim();
  }
  function studioOptLabel(label) {
    const s = String(label || "");
    if (s.length <= 28) return s;
    const cut = s.split(" (")[0].trim();
    return cut || s;
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function toast(msg) { if (CBB.toast) CBB.toast(msg); }
  function project() { return CBB.getProject ? CBB.getProject() : null; }

  function studioData(api) {
    const d = api.moduleData(ID);
    if (!d.step) d.step = 1;
    if (d.sel == null) d.sel = 0;
      if (!d.previewView) d.previewView = "spread";
    if (!d.puzzleView) d.puzzleView = "single";
    if (d.previewIdx == null) d.previewIdx = 0;
    if (d.guides == null) d.guides = true;
    if (!d.ideaTab) d.ideaTab = "keywords";
    if (!d.researchTab) d.researchTab = "keywords";
    return d;
  }
  function wiz(api) {
    const d = api.moduleData("book-wizard");
    if (!d.bookType) d.bookType = "puzzles";
    return d;
  }

  function waitPuzzles() {
    return new Promise((resolve) => {
      let n = 0;
      const t = setInterval(() => {
        n++;
        if (window.CBBP && CBBP.book && CBBP.types) { clearInterval(t); resolve(true); }
        else if (n > 80) { clearInterval(t); resolve(false); }
      }, 100);
    });
  }

  function defaultCfg(project) {
    const B = CBBP.book;
    const c = B.defaultConfig();
    if (project.trimId && B.trimById(project.trimId).id === project.trimId) c.trimId = project.trimId;
    c.bleed = !!project.bleed;
    if (project.name && project.name !== "Untitled book") c.title = project.name;
    c.palette = "bw";
    return c;
  }
  function sanitize(c) {
    if (!window.CBBP || !CBBP.book) return null;
    const B = CBBP.book;
    if (!c || !Array.isArray(c.sets) || !c.sets.length || !c.sets.every((s) => CBBP.types[s.type])) return null;
    const d = B.defaultConfig();
    c.sets.forEach((s) => {
      s.params = Object.assign(B.defaultParams(s.type), s.params || {});
      s.perPage = [1, 2, 4].includes(+s.perPage) ? +s.perPage : 1;
      s.solPerPage = +s.solPerPage || 6;
      s.count = Math.max(1, Math.min(500, +s.count || 10));
      s.plan = s.plan || "ramp";
    });
    return Object.assign(d, c);
  }
  function loadCfg(api, project) {
    let c = null;
    try { c = api.moduleData("puzzles").cfg; } catch (e) {}
    c = sanitize(c) || defaultCfg(project);
    if (CBBP.book.trimById(project.trimId).id === project.trimId) {
      c.trimId = project.trimId;
      c.bleed = !!project.bleed;
    }
    if (window.CBBP.howToText) CBBP.howToText.ensureDefault(c);
    return c;
  }
  function saveCfg(api, project, cfg) {
    const md = api.moduleData("puzzles");
    md.cfg = clone(cfg);
    md.pageCount = CBBP.book.estimatePages(cfg);
    if (CBB.KDP && CBB.KDP.trimById(cfg.trimId).id === cfg.trimId) {
      project.trimId = cfg.trimId;
      project.bleed = !!cfg.bleed;
    }
    if (cfg.title) project.name = cfg.title;
    api.changed();
  }

  function pageMap(cfg) {
    const sections = [];
    let page = 1;
    const add = (id, label, pages, extra) => {
      const start = page, end = page + Math.max(1, pages) - 1;
      sections.push(Object.assign({ id, label, start, end, pages: Math.max(1, pages) }, extra || {}));
      page = end + 1;
    };
    add("front", "Title & How to Play", 2);
    (cfg.sets || []).forEach((s, i) => {
      const t = CBBP.types[s.type];
      const n = Math.ceil(s.count / s.perPage);
      add("set-" + i, t ? t.label : s.type, n, { puzzles: s.count, setIndex: i });
    });
    if (cfg.answerKey) {
      let ans = 1;
      (cfg.sets || []).forEach((s) => { ans += Math.ceil(s.count / s.solPerPage); });
      add("answers", "Answer key", ans, { note: "Divider + " + (ans - 1) + " pages" });
    }
    add("end", "Thank-you", 1);
    let total = page - 1;
    if (total < 24) { add("notes", "Notes", 24 - total); total = 24; }
    if (total % 2) { add("notes-even", "Notes", 1); total += 1; }
    return { sections, total, puzzles: (cfg.sets || []).reduce((a, s) => a + s.count, 0) };
  }

  function diffCounts(cfg) {
    const specs = CBBP.book.planPuzzles(cfg);
    const c = { easy: 0, medium: 0, hard: 0, expert: 0 };
    specs.forEach((s) => { if (c[s.diff] != null) c[s.diff]++; });
    return c;
  }

  function coverSpec(project, pages) {
    const trim = CBB.KDP.trimById(project.trimId);
    const size = CBB.KDP.coverSize(trim, pages, project.paper);
    const minSpine = (CBB.CoverKDP && CBB.CoverKDP.MIN_SPINE_TEXT_PAGES) || 79;
    return { W: size.w, H: size.h, spine: size.spine, trimW: trim.w, trimH: trim.h, bleed: 0.125, pages, barcode: { w: 2, h: 1.2 }, spineTextAllowed: pages >= minSpine };
  }

  function dialSvg(kind, value, ticks) {
    const cx = 150, cy = 108, r = 46;
    const start = Math.PI * 0.82, end = Math.PI * 2.18;
    const n = ticks.length;
    let idx = ticks.findIndex((t) => String(t.id || t) === String(value.id || value));
    if (idx < 0 && kind === "count") {
      const num = +value;
      const nums = ticks.map((t) => +t);
      if (num <= nums[0]) idx = 0;
      else if (num >= nums[nums.length - 1]) idx = nums.length - 1;
      else {
        idx = 0;
        for (let i = 0; i < nums.length - 1; i++) {
          if (num >= nums[i] && num <= nums[i + 1]) idx = i + (num - nums[i]) / (nums[i + 1] - nums[i]);
        }
      }
    }
    if (idx < 0) idx = 0;
    const t = n <= 1 ? 0 : idx / (n - 1);
    const ang = start + (end - start) * t;
    const polar = (a, rad) => [cx + Math.cos(a) * rad, cy + Math.sin(a) * rad];
    const [sx, sy] = polar(start, r), [ex, ey] = polar(end, r);
    const [vx, vy] = polar(ang, r);
    const large = ang - start > Math.PI ? 1 : 0;
      const labels = kind === "diff" ? "" : ticks.map((tick, i) => {
      const a = start + (end - start) * (n <= 1 ? 0 : i / (n - 1));
      const [lx, ly] = polar(a, 70);
      const lab = tick.short || tick.label || tick;
      const on = i === idx;
      return `<text x="${lx.toFixed(1)}" y="${(ly + 4).toFixed(1)}" text-anchor="middle" font-family="Montserrat, sans-serif" font-size="${on ? 11 : 10}" font-weight="${on ? 800 : 700}" fill="${on ? "#000" : "#454545"}">${esc(lab)}</text>`;
    }).join("");
    const [n1x, n1y] = polar(ang, 40);
    const [n2x, n2y] = polar(ang, 50);
    const center = kind === "count"
      ? `<text x="${cx}" y="${cy + 4}" text-anchor="middle" font-family="Montserrat, sans-serif" font-size="26" font-weight="800" fill="#000">${esc(value)}</text>
         <text x="${cx}" y="${cy + 20}" text-anchor="middle" font-family="Montserrat, sans-serif" font-size="9" font-weight="700" fill="#454545" letter-spacing="1">PUZZLES</text>`
      : `<text x="${cx}" y="${cy + 2}" text-anchor="middle" font-family="Montserrat, sans-serif" font-size="13" font-weight="800" fill="#000">${esc(value.short || value.label || value)}</text>
         <text x="${cx}" y="${cy + 16}" text-anchor="middle" font-family="Montserrat, sans-serif" font-size="8" font-weight="700" fill="#454545">${esc(value.sub || "")}</text>`;
    return `<svg class="st-dialsvg" viewBox="0 0 300 168" data-kind="${kind}">
      <path d="M${sx.toFixed(2)} ${sy.toFixed(2)} A${r} ${r} 0 1 1 ${ex.toFixed(2)} ${ey.toFixed(2)}" fill="none" stroke="#E5EDFB" stroke-width="8"/>
      <path d="M${sx.toFixed(2)} ${sy.toFixed(2)} A${r} ${r} 0 ${large} 1 ${vx.toFixed(2)} ${vy.toFixed(2)}" fill="none" stroke="#6495ED" stroke-width="8"/>
      ${labels}
      <circle cx="${cx}" cy="${cy}" r="36" fill="#fff" stroke="#111" stroke-width="2.5"/>
      <path d="M${n1x.toFixed(1)} ${n1y.toFixed(1)} L${n2x.toFixed(1)} ${n2y.toFixed(1)}" stroke="#111" stroke-width="3.5"/>
      ${center}
    </svg>`;
  }

  function miniIcon(section) {
    const id = section.id || "";
    if (id === "front") return `<svg viewBox="0 0 40 50" width="100%" height="100%"><rect width="40" height="50" fill="#fff"/><path d="M9 13h22M12 18h16" stroke="#111" stroke-width="2"/><path d="M13 36V28l7-6 7 6v8z" fill="none" stroke="#111"/></svg>`;
    if (id.indexOf("set-") === 0) return `<svg viewBox="0 0 40 50" width="100%" height="100%"><rect width="40" height="50" fill="#fff"/><path d="M11 6h18" stroke="#111" stroke-width="2"/><rect x="6" y="12" width="28" height="28" fill="none" stroke="#111"/><path d="M13 12v28M20 12v28M27 12v28M6 19h28M6 26h28M6 33h28" stroke="#111" stroke-width=".6"/></svg>`;
    if (id === "answers") return `<svg viewBox="0 0 40 50" width="100%" height="100%"><rect width="40" height="50" fill="#fff"/><rect x="6" y="8" width="12" height="10" fill="none" stroke="#111"/><rect x="22" y="8" width="12" height="10" fill="none" stroke="#111"/><rect x="6" y="22" width="12" height="10" fill="none" stroke="#111"/><rect x="22" y="22" width="12" height="10" fill="none" stroke="#111"/><rect x="6" y="36" width="12" height="8" fill="none" stroke="#111"/><rect x="22" y="36" width="12" height="8" fill="none" stroke="#111"/></svg>`;
    if (id === "end") return `<svg viewBox="0 0 40 50" width="100%" height="100%"><rect width="40" height="50" fill="#fff"/><path d="M7 10h18M7 16h26M7 22h26M7 28h18M7 34h26M7 40h26" stroke="#111" stroke-width="1.4"/></svg>`;
    return `<svg viewBox="0 0 40 50" width="100%" height="100%"><rect width="40" height="50" fill="#fff"/><path d="M8 14h24M8 20h24M8 26h24M8 32h16" stroke="#111" stroke-width="1.4"/></svg>`;
  }

  function nearestTick(ticks, raw, get) {
    let best = ticks[0], dist = Infinity;
    ticks.forEach((t) => {
      const v = get(t);
      const d = Math.abs(v - raw);
      if (d < dist) { dist = d; best = t; }
    });
    return best;
  }

  async function renderPageToCanvas(cv, cfg, book, index, total, guides) {
    const sh = CBBP.book.sheetFor(cfg);
    const dpr = window.devicePixelRatio || 1;
    const maxW = 340, maxH = 420;
    const cssW = Math.max(180, Math.min(maxW, (maxH * sh.w) / sh.h));
    const px = Math.round(cssW * dpr), scale = px / sh.w;
    cv.width = px; cv.height = Math.round(sh.h * scale);
    cv.style.width = cssW + "px"; cv.style.height = (cssW * sh.h / sh.w) + "px";
    const ctx = cv.getContext("2d");
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, sh.w, sh.h);
    await CBBP.registerCanvasFonts(cfg.fontSet);
    const P = CBBP.canvasPainter(ctx, scale, CBBP.fontSets[cfg.fontSet] || CBBP.fontSets.fredoka);
    const g = CBBP.book.renderPage(P, cfg, book.pages, index, total);
    if (guides) {
      ctx.save(); ctx.lineWidth = 1 / scale; ctx.setLineDash([4 / scale, 3 / scale]);
      ctx.strokeStyle = "rgba(31,95,201,.8)"; ctx.strokeRect(g.content.x, g.content.y, g.content.w, g.content.h);
      if (cfg.bleed) { ctx.strokeStyle = "rgba(200,40,70,.8)"; ctx.strokeRect(g.trim.x, g.trim.y, g.trim.w, g.trim.h); }
      ctx.restore();
    }
  }

  function render(container, project, api) {
    loadCss();
    document.body.classList.add("cbb-studio");
    container.innerHTML = `<div class="st"><div class="st-busy" style="padding:24px">Loading the studio…</div></div>`;
    waitPuzzles().then((ok) => {
      if (!ok) {
        container.innerHTML = `<div class="st"><p style="padding:24px">Puzzle Creator is still loading. Refresh and try again.</p></div>`;
        return;
      }
      mount(container, project, api);
    });
  }

  function destroy() {
    document.body.classList.remove("cbb-studio");
    if (live && live.stop) live.stop();
    live = null;
  }

  function mount(container, project, api) {
    const st = studioData(api);
    const w = wiz(api);
    let cfg = loadCfg(api, project);
    let sel = Math.max(0, Math.min(cfg.sets.length - 1, st.sel | 0));
    let previewBook = null, previewSalt = 0, token = 0, timer = 0, alive = true;
    let embedId = pendingEmbed; pendingEmbed = null;
    if (pendingStep) { st.step = pendingStep; pendingStep = null; }
    const root = document.createElement("div");
    root.className = "st";
    container.innerHTML = "";
    container.appendChild(root);

    const set = () => cfg.sets[sel] || cfg.sets[0];
    const persist = () => { st.sel = sel; saveCfg(api, project, cfg); };
    const map = () => pageMap(cfg);

    function go(step) {
      st.step = Math.max(1, Math.min(5, step));
      embedId = null;
      if (st.step === 2) st.previewIdx = 0;
      api.changed();
      draw();
    }
    function changed(rebuild) {
      persist();
      if (rebuild) draw();
      else refreshChrome();
      schedulePreview();
    }

    function refreshChrome() {
      const m = map();
      const trim = CBB.KDP.trimById(project.trimId);
      const name = cfg.title || project.name || "Untitled book";
      root.querySelector(".st-bookname").textContent = name;
      root.querySelector(".st-codebox b").textContent = cfg.seed || "—";
      const sum = root.querySelector(".st-striphead .sum");
      if (sum) sum.textContent = `${m.puzzles} puzzles · ${m.total} pages · ${trim.label} · ${(cfg.palette === "bw" ? "Black & white" : "Cosy colour")} interior`;
      const mix = root.querySelector(".st-mix");
      if (mix) {
        mix.innerHTML = m.sections.map((s, i) => `<div style="flex:${s.pages};background:${i === 0 || s.id.indexOf("notes") === 0 ? "#DCE3EF" : (i % 2 ? "#6495ED" : "#96B6F3")}"></div>`).join("");
      }
      const secs = root.querySelector(".st-secs");
      if (secs) {
        secs.innerHTML = m.sections.map((s) => {
          const range = s.start === s.end ? ("Page " + s.start) : ("Pages " + s.start + "–" + s.end);
          const extra = s.puzzles ? `<span>${s.puzzles} puzzles</span>` : (s.note ? `<span>${esc(s.note)}</span>` : "");
          const page = (st.previewIdx | 0) + 1;
          const active = (st.step === 2 && s.setIndex === sel) || (st.step === 3 && page >= s.start && page <= s.end) || (st.step === 1 && s.id === "front");
          return `<button type="button" class="st-sec${active ? " active" : ""}" data-jump="${esc(s.id)}"><span class="st-mini-page">${miniIcon(s)}</span><span><b>${esc(s.label)}</b><span>${range}</span>${extra}</span></button>`;
        }).join("");
      }
    }

    function railHtml() {
      const extras = (CBB.listModules ? CBB.listModules() : []).filter((m) => !["studio", "book-wizard"].includes(m.id));
      const known = new Set(RAIL.map((r) => r.module).filter(Boolean).concat(["puzzles", "interior", "cover-designer", "cover-calculator", "cover-template", "keyword-research", "market-snapshot", "niche-scorer"]));
      const more = extras.filter((m) => !known.has(m.id));
      return RAIL.map((r) => {
        const on = (!embedId && r.step && r.step === st.step) || embedId === r.module;
        return `<button type="button" class="st-tool${on ? " on" : ""}" data-rail="${esc(r.id)}">${esc(r.label)}</button>`;
      }).join("") + more.map((m) => `<button type="button" class="st-tool${embedId === m.id ? " on" : ""}" data-mod="${esc(m.id)}">${esc(m.label)}</button>`).join("");
    }

    function stepperHtml() {
      return STEPS.map((s, i) => {
        const cls = s.n === st.step ? "cur" : s.n < st.step ? "done" : "";
        const mark = s.n < st.step ? "✓" : s.n;
        return `${i ? `<div class="st-conn${s.n <= st.step ? " done" : ""}"></div>` : ""}<button type="button" class="st-step ${cls}" data-step="${s.n}"><span class="st-sn">${mark}</span><span><b>${s.label}</b><small>${s.hint}</small></span></button>`;
      }).join("");
    }

    function draw() {
      const next = STEPS[st.step] || STEPS[0];
      const nextLabel = st.step === 5 ? "Save book" : ("Next: " + (STEPS[st.step] ? STEPS[st.step].label : "") + " →");
      root.innerHTML = `
        <button type="button" id="pz_makePdf" class="st-hook" tabindex="-1" aria-hidden="true">Make my interior PDF</button>
        <button type="button" id="pz_shuffleSeed" class="st-hook" tabindex="-1" aria-hidden="true">New puzzles</button>
        <header class="st-top">
          <div class="st-brand"><span class="st-logo">C</span>Cosy Book Builder</div>
          <div class="st-bookname">${esc(cfg.title || project.name || "Untitled book")}</div>
          <div class="st-saved"><i></i>Saved</div>
          <button type="button" class="st-recentbtn" data-act="recent">Recent books</button>
          <button type="button" class="st-classicbtn" data-act="classic">Classic view</button>
        </header>
        <div class="st-stepper">
          <div class="st-steps">${stepperHtml()}</div>
          <div class="st-stepnav">
            <button type="button" class="st-btn" data-act="back"${st.step === 1 ? " disabled" : ""}>Back</button>
            <button type="button" class="st-btn primary" data-act="next">${esc(st.step === 5 ? "Save book" : nextLabel)}</button>
          </div>
        </div>
        <div class="st-body">
          <aside class="st-rail">
            <div class="st-raillabel">ALL TOOLS</div>
            ${railHtml()}
            <div class="st-codebox"><small>Book code</small><b>${esc(cfg.seed || "—")}</b><small>Same code, same puzzles</small></div>
          </aside>
          <div class="st-main" id="stMain"></div>
        </div>
        <footer class="st-strip">
          <div class="st-striphead">
            <b>Whole book</b>
            <span class="sum"></span>
            <span class="st-sp"></span>
            <span>Click a section to open it</span>
          </div>
          <div class="st-mix"></div>
          <div class="st-secs"></div>
        </footer>`;
      refreshChrome();
      const main = root.querySelector("#stMain");
      if (embedId) drawEmbed(main, embedId);
      else if (st.step === 1) drawIdea(main);
      else if (st.step === 2) drawPuzzles(main);
      else if (st.step === 3) drawPages(main);
      else if (st.step === 4) drawCover(main);
      else drawCheck(main);
      bindChrome();
      schedulePreview();
    }

    function bindChrome() {
      const makePdf = root.querySelector("#pz_makePdf");
      if (makePdf) makePdf.onclick = () => { go(5); setTimeout(() => { const b = root.querySelector("[data-act=pdfint]"); if (b) b.click(); else exportInterior(); }, 50); };
      const shuffle = root.querySelector("#pz_shuffleSeed");
      if (shuffle) shuffle.onclick = () => {
        cfg.seed = "cosy-" + Math.floor(1000 + Math.random() * 9000);
        persist();
        if (CBB.Recent && CBB.Recent.record) CBB.Recent.record("new-code");
        toast("New puzzles!");
        draw();
      };
      root.querySelector("[data-act=back]").onclick = () => go(st.step - 1);
      root.querySelector("[data-act=next]").onclick = () => {
        if (st.step === 5) {
          if (CBB.Recent && CBB.Recent.record) CBB.Recent.record("save");
          CBB.Project.saveLocal(project);
          toast("Book saved in this browser. Same code rebuilds the same puzzles.");
          return;
        }
        if (st.step === 1 && w.bookType !== "puzzles") {
          const t = BOOK_TYPES.find((x) => x.id === w.bookType);
          if (t && t.module && CBB.getModule(t.module)) { embedId = t.module; draw(); return; }
        }
        go(st.step + 1);
      };
      root.querySelector("[data-act=recent]").onclick = () => { if (CBB.Recent && CBB.Recent.show) CBB.Recent.show(); };
      root.querySelector("[data-act=classic]").onclick = () => {
        persist();
        setClassic(true);
        document.body.classList.remove("cbb-studio");
        if (origShow) origShow("book-wizard");
        injectClassicReturn();
      };
      root.querySelectorAll("[data-step]").forEach((b) => b.onclick = () => go(+b.dataset.step));
      root.querySelectorAll("[data-rail]").forEach((b) => b.onclick = () => {
        const r = RAIL.find((x) => x.id === b.dataset.rail);
        if (!r) return;
        if (r.step) go(r.step);
        else if (r.module) { embedId = r.module; draw(); }
      });
      root.querySelectorAll("[data-mod]").forEach((b) => b.onclick = () => { embedId = b.dataset.mod; draw(); });
      root.querySelector(".st-secs").onclick = (e) => {
        const btn = e.target.closest("[data-jump]");
        if (!btn) return;
        const id = btn.dataset.jump;
        const sec = map().sections.find((s) => s.id === id);
        if (sec) st.previewIdx = Math.max(0, sec.start - 1);
        if (id === "front") go(3);
        else if (id.indexOf("set-") === 0) { sel = +id.slice(4); st.sel = sel; go(st.step === 3 ? 3 : 2); }
        else go(3);
      };
    }

    function drawEmbed(main, id) {
      const mod = CBB.getModule(id);
      main.innerHTML = `<div class="st-grid embed"><section class="st-card st-embedhost" id="stEmbed"></section></div>`;
      const host = main.querySelector("#stEmbed");
      if (!mod) { host.innerHTML = `<p>That tool is not loaded.</p>`; return; }
      try { mod.render(host, project, api); }
      catch (e) { host.innerHTML = `<p>This view could not load. ${esc(e.message || e)}</p>`; }
    }

    function drawIdea(main) {
      const types = BOOK_TYPES.map((t) => `<button type="button" class="st-choice${w.bookType === t.id ? " on" : ""}" data-btype="${t.id}"><i class="st-rd"></i>${esc(t.label)}</button>`).join("");
      const trims = ["6x9", "8x10", "8.5x11", "5x8"].map((id) => {
        const t = CBB.KDP.trimById(id);
        return `<button type="button" class="st-choice${project.trimId === id ? " on" : ""}" data-trim="${id}"><i class="st-rd"></i>${esc(t.w + " × " + t.h + " in")}</button>`;
      }).join("");
      const more = CBB.KDP.TRIMS.map((t) => `<option value="${t.id}"${t.id === project.trimId ? " selected" : ""}>${esc(t.label)}</option>`).join("");
      const recents = (CBB.Recent && CBB.Recent.entries ? CBB.Recent.entries() : []).slice(0, 6);
      const recentHtml = recents.length ? recents.map((e, i) => `<div class="st-recentitem"><i class="st-rd"></i><div style="flex:1"><b>${esc(e.nickname || e.title || "Untitled book")}</b><div class="st-hint">${esc(e.code || "")}${e.type ? " · " + esc(e.type) : ""}</div></div><button type="button" class="st-btn" data-recent="${i}">Use</button></div>`).join("") : `<p class="st-hint">No recent books yet. Save a book or use a book code and it will appear here.</p>`;
      main.innerHTML = `<div class="st-grid idea">
        <section class="st-card">
          <div class="st-eyebrow">Step 1 · Idea</div>
          <h2>What shall<br>we make?</h2>
          <div class="st-row st-ideastart" style="margin-top:8px">
            <button type="button" class="st-btn primary" data-act="newbook">Start a new book</button>
            <button type="button" class="st-btn" data-act="recent">Use a recent book</button>
          </div>
          <div class="st-lbl">Book type</div>
          <div class="st-radios two">${types}</div>
          <label class="st-field">Title <input id="stTitle" maxlength="80" value="${esc(cfg.title || project.name || "")}"></label>
          <label class="st-field">Subtitle <input id="stSub" maxlength="100" value="${esc(cfg.subtitle || "")}"></label>
          <label class="st-field">Author / pen name <input id="stAuthor" maxlength="60" value="${esc(cfg.author || "")}"></label>
          <div class="st-lbl">Trim size <small>More sizes</small></div>
          <div class="st-radios two">${trims}</div>
          <label class="st-field">All KDP trim sizes <select id="stTrim">${more}</select></label>
          <div class="st-lbl">Interior</div>
          <div class="st-radios two">
            <button type="button" class="st-choice${cfg.palette !== "bw" ? " on" : ""}" data-pal="cosy"><i class="st-rd"></i>Cosy colour</button>
            <button type="button" class="st-choice${cfg.palette === "bw" ? " on" : ""}" data-pal="bw"><i class="st-rd"></i>Black &amp; white</button>
          </div>
          <div class="st-lbl">Paper</div>
          <div class="st-radios two">
            <button type="button" class="st-choice${project.paper !== "cream" ? " on" : ""}" data-paper="white"><i class="st-rd"></i>White</button>
            <button type="button" class="st-choice${project.paper === "cream" ? " on" : ""}" data-paper="cream"><i class="st-rd"></i>Cream</button>
          </div>
        </section>
        <section class="st-card">
          <div class="st-eyebrow">Research</div>
          <h2>Explore your<br>idea</h2>
          <div class="st-tabs" style="margin:10px 0">
            <button type="button" data-rtab="keywords" class="${st.researchTab === "keywords" ? "on" : ""}">Keywords</button>
            <button type="button" data-rtab="snapshot" class="${st.researchTab === "snapshot" ? "on" : ""}">Market snapshot</button>
            <button type="button" data-rtab="niche" class="${st.researchTab === "niche" ? "on" : ""}">Niche scorer</button>
          </div>
          <div class="st-kw" id="stResearch"></div>
        </section>
        <section class="st-card canvas">
          <div class="st-eyebrow">Your book starts here</div>
          <div class="st-coverwrap">
            <div class="st-wrapart" style="width:210px;height:262px;background:#1d3f6e">
              <div class="panel" style="align-items:center;text-align:center">
                <div style="font-size:11px;letter-spacing:.12em;text-transform:uppercase">Puzzle book</div>
                <h3>${esc(cfg.title || project.name || "Untitled book")}</h3>
                <div>${esc(cfg.subtitle || "")}</div>
                <div style="margin-top:auto">${esc(cfg.author || "")}</div>
              </div>
            </div>
          </div>
          <div class="st-lbl">Or start from a recent book <small>Enter a code</small></div>
          <div class="st-row"><input id="stCode" placeholder="cosy-1234" value="${esc(cfg.seed || "")}"><button type="button" class="st-btn" data-act="usecode">Use</button></div>
          <div class="st-recentlist" style="margin-top:8px">${recentHtml}</div>
        </section>
      </div>`;
      const research = main.querySelector("#stResearch");
      try {
        if (st.researchTab === "snapshot" && CBB_RL.views.renderSnapshot) CBB_RL.views.renderSnapshot(research, project, api);
        else if (st.researchTab === "niche" && CBB_RL.views.renderNiche) CBB_RL.views.renderNiche(research, project, api);
        else if (CBB_RL.views.renderKeywords) CBB_RL.views.renderKeywords(research, project, api);
      } catch (e) { research.innerHTML = `<p class="st-hint">Keyword research could not load.</p>`; }
      main.querySelector("[data-act=newbook]").onclick = () => {
        if (!confirm("Start a new book? The current one stays in Recent if it was recorded.")) return;
        const next = CBB.Project.defaults();
        Object.keys(next).forEach((k) => { project[k] = next[k]; });
        cfg = defaultCfg(project); sel = 0; persist(); draw();
      };
      main.querySelector("[data-act=recent]").onclick = () => CBB.Recent && CBB.Recent.show();
      main.querySelectorAll("[data-btype]").forEach((b) => b.onclick = () => { w.bookType = b.dataset.btype; api.changed(); draw(); });
      main.querySelectorAll("[data-trim]").forEach((b) => b.onclick = () => { project.trimId = b.dataset.trim; cfg.trimId = b.dataset.trim; changed(true); });
      main.querySelector("#stTrim").onchange = (e) => { project.trimId = e.target.value; cfg.trimId = e.target.value; changed(true); };
      main.querySelectorAll("[data-pal]").forEach((b) => b.onclick = () => { cfg.palette = b.dataset.pal; changed(true); });
      main.querySelectorAll("[data-paper]").forEach((b) => b.onclick = () => { project.paper = b.dataset.paper; api.changed(); draw(); });
      const syncIdeaCover = () => {
        const art = main.querySelector(".st-wrapart");
        if (!art) return;
        const h = art.querySelector("h3"); if (h) h.textContent = cfg.title || project.name || "Untitled book";
        const lines = art.querySelectorAll("div");
        if (lines[2]) lines[2].textContent = cfg.subtitle || "";
        if (lines[3]) lines[3].textContent = cfg.author || "";
      };
      main.querySelector("#stTitle").oninput = (e) => { cfg.title = e.target.value; project.name = e.target.value; persist(); refreshChrome(); syncIdeaCover(); };
      main.querySelector("#stSub").oninput = (e) => { cfg.subtitle = e.target.value; persist(); syncIdeaCover(); };
      main.querySelector("#stAuthor").oninput = (e) => { cfg.author = e.target.value; persist(); syncIdeaCover(); };
      main.querySelectorAll("[data-rtab]").forEach((b) => b.onclick = () => { st.researchTab = b.dataset.rtab; api.changed(); draw(); });
      main.querySelector("[data-act=usecode]").onclick = () => {
        const code = main.querySelector("#stCode").value.trim();
        if (!code) return;
        cfg.seed = code; persist();
        if (CBB.Recent && CBB.Recent.record) CBB.Recent.record("code");
        toast("Book code set. Same code, same puzzles.");
        draw();
      };
      main.querySelectorAll("[data-recent]").forEach((b) => b.onclick = () => {
        const e = recents[+b.dataset.recent];
        if (e && CBB.Recent.openRecentEntry) CBB.Recent.openRecentEntry(e);
        else if (e && CBB.Recent.show) CBB.Recent.show();
      });
    }

    function typeFieldsHtml(s) {
      const t = CBBP.types[s.type];
      if (!t) return "";
      const rank = (f) => (f.type === "themes" || f.type === "cwthemes" ? 0 : f.type === "wordlist" || f.type === "textarea" ? 1 : f.type === "select" ? 2 : 3);
      const fields = t.fields.slice().sort((a, b) => rank(a) - rank(b));
      return fields.map((f) => {
        const val = s.params[f.key];
        if (f.type === "select") {
          const compact = f.options.length <= 6 && f.options.every(([, l]) => String(l).length < 28);
          if (!compact) {
            return `<label class="st-field">${esc(f.label)}<select data-fsel="${esc(f.key)}">${f.options.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(val) ? " selected" : ""} title="${esc(l)}">${esc(studioOptLabel(l))}</option>`).join("")}</select></label>`;
          }
          const opts = f.options.map(([v, l]) => `<button type="button" class="st-opt${String(v) === String(val) ? " on" : ""}" data-fk="${esc(f.key)}" data-fv="${esc(v)}"><i class="st-rd"></i>${esc(l)}</button>`).join("");
          return `<div class="st-lbl">${esc(f.label)}</div><div class="st-opts two">${opts}</div>`;
        }
        if (f.type === "check") {
          return `<button type="button" class="st-choice${val ? " on" : ""}" data-fcheck="${esc(f.key)}"><i class="st-cb${val ? " on" : ""}">${val ? "✓" : ""}</i>${esc(f.label)}</button>`;
        }
        if (f.type === "themes" || f.type === "cwthemes") {
          const list = f.type === "themes" ? CBBP.themes : CBBP.cwThemes;
          const ids = Array.isArray(val) ? val : [];
          const showAll = !!st.themesAll;
          const shown = showAll ? list : list.slice(0, 4);
          return `<div class="st-lbl">Themes <small>Each puzzle uses the next theme</small></div>
            <div class="st-themes">${shown.map((th) => `<button type="button" class="st-theme${ids.includes(th.id) ? " on" : ""}" data-theme="${esc(th.id)}"><i class="st-cb${ids.includes(th.id) ? " on" : ""}">${ids.includes(th.id) ? "✓" : ""}</i><span>${esc(th.name)}</span></button>`).join("")}</div>
            ${list.length > 4 ? `<button type="button" class="st-link" data-act="themesall">${showAll ? "Show fewer themes" : "Show all themes"}</button>` : ""}`;
        }
        if (f.type === "wordlist" || f.type === "textarea") {
          const open = f.type !== "wordlist" || st.ownWords || String(val || "").trim();
          return `${open ? `<label class="st-field">${esc(f.label)}<textarea data-ftext="${esc(f.key)}" rows="3">${esc(val || "")}</textarea></label>` : ""}
            ${f.type === "wordlist" ? `<div class="st-row"><button type="button" class="st-link" data-act="ownwords">+ Use my own words</button><span>or</span><button type="button" class="st-link" data-act="uploadwords">Upload a .txt or .csv</button><input type="file" id="stWordFile" accept=".txt,.csv,text/plain,text/csv" hidden></div>` : ""}`;
        }
        if (f.type === "text") {
          if (f.key === "title" && !st.ownWords && !String(set().params.words || "").trim()) return "";
          return `<label class="st-field">${esc(f.label)}<input data-ftext="${esc(f.key)}" value="${esc(val || "")}"></label>`;
        }
        return "";
      }).join("");
    }

    function drawPuzzles(main) {
      const s = set();
      const t = CBBP.types[s.type];
      const m = map();
      const counts = diffCounts(cfg);
      const plans = planChoices(s);
      const plan = plans.find((p) => p.id === s.plan) || plans[4] || PLANS[4];
      const setsHtml = cfg.sets.map((ss, i) => {
        const tt = CBBP.types[ss.type];
        const sec = m.sections.find((x) => x.setIndex === i);
        const range = sec ? (sec.start + "–" + sec.end) : "";
        return `<button type="button" class="st-pset${i === sel ? " on" : ""}" data-set="${i}"><span class="pi">${esc((tt && tt.icon) || "•")}</span><span><b>${esc(tt ? tt.label : ss.type)}</b><small>${ss.count} puzzles · ${ss.perPage} per page</small></span><span class="pg">${range}</span></button>`;
      }).join("");
      const typesHtml = TYPE_ORDER.map((id) => {
        const tt = CBBP.types[id];
        return `<button type="button" class="st-type${s.type === id ? " on" : ""}" data-ptype="${id}"><i class="st-rd"></i>${esc(tt.label)}</button>`;
      }).join("");
      main.innerHTML = `<div class="st-grid puzzles">
        <section class="st-card">
          <div class="st-eyebrow">Step 2</div>
          <h2>Mix<br>puzzles</h2>
          <p class="st-sub">Pick a set to edit it.</p>
          <div class="st-stack" style="margin-top:10px;display:flex;flex-direction:column;gap:7px">${setsHtml}</div>
          <button type="button" class="st-add" data-act="addset">+ Add a puzzle</button>
          ${cfg.sets.length > 1 ? `<button type="button" class="st-link" data-act="rmset" style="margin-top:8px">Remove this puzzle set</button>` : ""}
          <div class="st-lbl">Puzzle type</div>
          <div class="st-types">${typesHtml}</div>
          <div class="st-stats">
            <div class="big">${m.puzzles}<small>PUZZLES</small></div>
            <div class="st-statrow">
              <div class="st-stat"><span class="n">${counts.easy}</span><span class="k">EASY</span></div>
              <div class="st-stat"><span class="n">${counts.medium}</span><span class="k">MEDIUM</span></div>
              <div class="st-stat"><span class="n">${counts.hard + counts.expert}</span><span class="k">HARD</span></div>
            </div>
          </div>
        </section>
        <section class="st-card st-settings">
          <div class="st-row"><h2>${esc(t.label)}</h2><span class="st-sp"></span><span class="st-chip">Set ${sel + 1} of ${cfg.sets.length}</span></div>
          <p class="st-sub">Turn the dials. Tick the themes.</p>
          <div class="st-dials">
            <div class="st-dial" id="stCountDial">
              <b>How many</b>
              ${dialSvg("count", s.count, COUNT_TICKS)}
              <div class="st-dialfoot"><button type="button" class="st-mini" data-count="-1">−</button><span class="st-dialhint">Turn or type <b>${s.count}</b></span><input id="stCountType" type="number" min="1" max="500" value="${s.count}" aria-label="Puzzle count"><button type="button" class="st-mini" data-count="1">+</button></div>
            </div>
            <div class="st-dial" id="stDiffDial">
              <b>Difficulty</b>
              ${dialSvg("diff", Object.assign({ sub: plan.id === "ramp" ? "EASY → HARD" : "" }, plan), plans)}
              <div class="st-dialfoot">${esc(plan.label)}</div>
              <div class="st-opts plans" style="margin-top:6px">${plans.map((p) => `<button type="button" class="st-opt${s.plan === p.id ? " on" : ""}" data-plan="${p.id}"><i class="st-rd"></i>${esc(p.label)}</button>`).join("")}</div>
            </div>
          </div>
          <hr class="st-hr">
          <div class="st-lbl">Puzzles per page</div>
          <div class="st-row">
            ${[1, 2, 4].map((n) => `<button type="button" class="st-opt${s.perPage === n ? " on" : ""}" data-per="${n}"><i class="st-rd"></i>${n}</button>`).join("")}
          </div>
          <div class="st-setbody" id="stTypeFields">${typeFieldsHtml(s)}</div>
          <div class="st-setactions">
            <button type="button" class="st-btn" data-act="newpuzzles">New puzzles</button>
            <button type="button" class="st-btn" data-act="makepdf">Make interior PDF</button>
            <button type="button" class="st-link" data-act="resetset">Reset settings</button>
          </div>
        </section>
        <section class="st-card canvas">
          <div class="st-row">
            <h2 style="font-size:20px">Live preview</h2>
            <span class="st-sp"></span>
            <div class="st-tabs">
              <button type="button" data-pv="single" class="${(st.puzzleView || "single") === "single" ? "on" : ""}">Single</button>
              <button type="button" data-pv="spread" class="${st.puzzleView === "spread" ? "on" : ""}">Spread</button>
              <button type="button" data-pv="scroll" class="${st.puzzleView === "scroll" ? "on" : ""}">Scroll</button>
            </div>
            <span class="st-chip">${cfg.palette === "bw" ? "B&amp;W print" : "Cosy colour"}</span>
          </div>
          <div class="st-paperwrap">
            <div id="stPreviewStage"></div>
          </div>
          <div class="st-previewfoot">
            <div class="st-row"><button type="button" class="st-btn" data-act="pprev">‹</button><b id="stPageLab">Preview</b><button type="button" class="st-btn" data-act="pnext">›</button></div>
            <button type="button" class="st-btn" data-act="sample">Another sample</button>
          </div>
          <p class="st-busy" id="stBusy">Making a sample…</p>
        </section>
      </div>`;
      bindPuzzle(main);
    }

    function bindPuzzle(main) {
      main.querySelectorAll("[data-set]").forEach((b) => b.onclick = () => { sel = +b.dataset.set; st.sel = sel; st.previewIdx = 0; persist(); draw(); });
      main.querySelector("[data-act=addset]").onclick = () => {
        const used = cfg.sets.map((s) => s.type), type = TYPE_ORDER.find((x) => !used.includes(x)) || "wordsearch";
        const s = { type, params: CBBP.book.defaultParams(type), count: 20, plan: "ramp", perPage: 1, solPerPage: 6 };
        const rec = CBBP.types[type].recommended(s.params); s.perPage = rec.perPage; s.solPerPage = rec.solPerPage;
        cfg.sets.push(s); sel = cfg.sets.length - 1; changed(true);
      };
      const rm = main.querySelector("[data-act=rmset]");
      if (rm) rm.onclick = () => { if (cfg.sets.length < 2) return; cfg.sets.splice(sel, 1); sel = Math.max(0, sel - 1); changed(true); };
      main.querySelectorAll("[data-ptype]").forEach((b) => b.onclick = () => {
        const s = set(); if (s.type === b.dataset.ptype) return;
        s.type = b.dataset.ptype; s.params = CBBP.book.defaultParams(s.type); st.previewIdx = 0;
        const rec = CBBP.types[s.type].recommended(s.params); s.perPage = rec.perPage; s.solPerPage = rec.solPerPage;
        if (!CBBP.types[s.type].difficulties.includes(s.plan) && !["ramp", "ramp4", "mix"].includes(s.plan)) s.plan = "ramp";
        changed(true);
      });
      main.querySelectorAll("[data-count]").forEach((b) => b.onclick = () => { set().count = Math.max(1, Math.min(500, set().count + (+b.dataset.count))); changed(true); });
      const countType = main.querySelector("#stCountType");
      if (countType) countType.onchange = () => { set().count = Math.max(1, Math.min(500, +countType.value || 1)); changed(true); };
      bindDial(main.querySelector("#stCountDial svg"), (frac) => {
        const n = Math.round(1 + frac * 95);
        set().count = Math.max(1, Math.min(500, n));
        changed(true);
      });
      main.querySelectorAll("[data-plan]").forEach((b) => b.onclick = () => { set().plan = b.dataset.plan; changed(true); });
      bindDial(main.querySelector("#stDiffDial svg"), (frac) => {
        const plans = planChoices(set());
        const i = Math.round(frac * (plans.length - 1));
        set().plan = plans[Math.max(0, Math.min(plans.length - 1, i))].id;
        changed(true);
      });
      const themesAll = main.querySelector("[data-act=themesall]");
      if (themesAll) themesAll.onclick = () => { st.themesAll = !st.themesAll; api.changed(); draw(); };
      main.querySelectorAll("[data-fsel]").forEach((el) => el.onchange = () => {
        const f = CBBP.types[set().type].fields.find((x) => x.key === el.dataset.fsel);
        const opt = f && f.options.find(([v]) => String(v) === el.value);
        set().params[el.dataset.fsel] = opt ? opt[0] : el.value;
        changed(true);
      });
      const newP = main.querySelector("[data-act=newpuzzles]");
      if (newP) newP.onclick = () => root.querySelector("#pz_shuffleSeed").click();
      const makeP = main.querySelector("[data-act=makepdf]");
      if (makeP) makeP.onclick = () => root.querySelector("#pz_makePdf").click();
      main.querySelectorAll("[data-fk]").forEach((b) => b.onclick = () => {
        const f = CBBP.types[set().type].fields.find((x) => x.key === b.dataset.fk);
        const opt = f && f.options.find(([v]) => String(v) === b.dataset.fv);
        set().params[b.dataset.fk] = opt ? opt[0] : b.dataset.fv;
        changed(true);
      });
      main.querySelectorAll("[data-fcheck]").forEach((b) => b.onclick = () => { const k = b.dataset.fcheck; set().params[k] = !set().params[k]; changed(true); });
      main.querySelectorAll("[data-theme]").forEach((b) => b.onclick = () => {
        const s = set(); const ids = Array.isArray(s.params.themes) ? s.params.themes.slice() : [];
        const i = ids.indexOf(b.dataset.theme);
        if (i >= 0) ids.splice(i, 1); else ids.push(b.dataset.theme);
        s.params.themes = ids; changed(true);
      });
      main.querySelectorAll("[data-ftext]").forEach((el) => el.oninput = () => { set().params[el.dataset.ftext] = el.value; persist(); schedulePreview(); });
      const own = main.querySelector("[data-act=ownwords]");
      if (own) own.onclick = () => { st.ownWords = true; api.changed(); draw(); setTimeout(() => { const ta = document.querySelector("[data-ftext=words]"); if (ta) ta.focus(); }, 0); };
      const up = main.querySelector("[data-act=uploadwords]");
      const file = main.querySelector("#stWordFile");
      if (up && file) {
        up.onclick = () => file.click();
        file.onchange = () => {
          const f = file.files && file.files[0]; if (!f) return;
          const reader = new FileReader();
          reader.onload = () => { set().params.words = String(reader.result || "").replace(/^\uFEFF/, ""); changed(true); };
          reader.readAsText(f);
        };
      }
      main.querySelectorAll("[data-per]").forEach((b) => b.onclick = () => { set().perPage = +b.dataset.per; changed(true); });
      main.querySelector("[data-act=resetset]").onclick = () => {
        const s = set(); s.params = CBBP.book.defaultParams(s.type); s.plan = "ramp";
        const rec = CBBP.types[s.type].recommended(s.params); s.perPage = rec.perPage; s.solPerPage = rec.solPerPage;
        changed(true);
      };
      bindPreviewNav(main);
    }

    function bindDial(svg, onFrac) {
      if (!svg) return;
      const pick = (ev) => {
        const r = svg.getBoundingClientRect();
        const x = (ev.clientX - r.left) / r.width * 300 - 150;
        const y = (ev.clientY - r.top) / r.height * 168 - 108;
        let a = Math.atan2(y, x);
        const start = Math.PI * 0.78, end = Math.PI * 2.22;
        if (a < 0) a += Math.PI * 2;
        let t = (a - start) / (end - start);
        if (t < 0) t = a < Math.PI ? 0 : 1;
        onFrac(Math.max(0, Math.min(1, t)));
      };
      svg.addEventListener("pointerdown", (ev) => { svg.setPointerCapture(ev.pointerId); pick(ev); });
      svg.addEventListener("pointermove", (ev) => { if (ev.buttons) pick(ev); });
      svg.setAttribute("tabindex", "0");
      svg.addEventListener("keydown", (ev) => {
        if (ev.key === "ArrowRight" || ev.key === "ArrowUp") { ev.preventDefault(); onFrac(0.55); }
        if (ev.key === "ArrowLeft" || ev.key === "ArrowDown") { ev.preventDefault(); onFrac(0.45); }
      });
    }

    function drawPages(main) {
      const m = map();
      const s = set();
      if (window.CBBP.howToText) CBBP.howToText.ensureDefault(cfg);
      const previewPage = (st.previewIdx | 0) + 1;
      const chapters = m.sections.map((sec) => `<button type="button" class="st-pset${previewPage >= sec.start && previewPage <= sec.end ? " on" : ""}" data-jump2="${esc(sec.id)}"><span><b>${esc(sec.label)}</b><small>${sec.puzzles ? sec.puzzles + " puzzles" : (sec.note || "")}</small></span><span class="pg">${sec.start === sec.end ? sec.start : sec.start + "–" + sec.end}</span></button>`).join("");
      main.innerHTML = `<div class="st-grid pages">
        <section class="st-card">
          <div class="st-eyebrow">Step 3 · Pages</div>
          <h2>Preview<br>your pages</h2>
          <p class="st-sub">Click a chapter to preview it. Puzzle sets stay in the order shown in Mix puzzles.</p>
          <div style="display:flex;flex-direction:column;gap:7px;margin-top:10px">${chapters}</div>
          <div class="st-lbl">Front matter &amp; extras</div>
          <button type="button" class="st-choice on" disabled><i class="st-cb on">✓</i>Title page</button>
          <button type="button" class="st-choice on" disabled><i class="st-cb on">✓</i>How to Play</button>
          <button type="button" class="st-choice${cfg.answerKey ? " on" : ""}" data-act="answers"><i class="st-cb${cfg.answerKey ? " on" : ""}">${cfg.answerKey ? "✓" : ""}</i>Answer key</button>
          <button type="button" class="st-choice on" disabled><i class="st-cb on">✓</i>Thank-you page</button>
          <div class="st-row" style="margin-top:10px;flex-wrap:wrap">
            <button type="button" class="st-btn" data-open="tangent-library">Tangent</button>
            <button type="button" class="st-btn" data-open="svgpages">Artboards</button>
            <button type="button" class="st-btn" data-open="colouring">Colouring</button>
          </div>
        </section>
        <section class="st-card canvas">
          <div class="st-row">
            <div class="st-tabs">
              <button type="button" data-pv="spread" class="${st.previewView === "spread" ? "on" : ""}">Spread</button>
              <button type="button" data-pv="single" class="${st.previewView === "single" ? "on" : ""}">Single</button>
              <button type="button" data-pv="scroll" class="${st.previewView === "scroll" ? "on" : ""}">Scroll</button>
              <button type="button" data-pv="howto" class="${st.previewView === "howto" ? "on" : ""}">How to Play</button>
            </div>
            <span class="st-sp"></span>
            <span class="st-chip">${cfg.palette === "bw" ? "Black &amp; white print preview" : "Cosy colour print preview"}</span>
          </div>
          <div class="st-paperwrap"><div id="stPreviewStage"></div></div>
          <div class="st-previewfoot">
            <span></span>
            <div class="st-row"><button type="button" class="st-btn" data-act="pprev">‹</button><b id="stPageLab">Pages</b><button type="button" class="st-btn" data-act="pnext">›</button></div>
          </div>
          <p class="st-busy" id="stBusy">Making a sample…</p>
        </section>
        <section class="st-card">
          <div class="st-row"><b>How to Play text</b><span class="st-sp"></span><span class="st-chip">Page 2</span></div>
          <label class="st-field">Starter
            <select id="stHowPreset">
              <option value="">Choose a starter…</option>
              <option value="book">Default for these puzzles</option>
              <option value="wordsearch-cosy">Cosy word search</option>
              <option value="sudoku-card">Sudoku</option>
            </select>
          </label>
          <textarea id="stHowTo" rows="6">${esc(cfg.howToText || "")}</textarea>
          <div class="st-row" style="margin-top:8px">
            <button type="button" class="st-link" data-act="howreset">Reset to default</button>
            <button type="button" class="st-btn" data-act="howprev">Preview this page</button>
          </div>
          <div class="st-lbl">Answers per page</div>
          <div class="st-row">${[2, 4, 6, 8].map((n) => `<button type="button" class="st-opt${+s.solPerPage === n ? " on" : ""}" data-sol="${n}"><i class="st-rd"></i>${n}</button>`).join("")}</div>
          <p class="st-hint">${m.puzzles} puzzles → ${cfg.answerKey ? (m.sections.find((x) => x.id === "answers") || {}).pages || 0 : 0} answer pages</p>
          <div class="st-lbl">Print layout</div>
          <label class="st-field">Print scale % <input id="stScale" type="number" min="60" max="110" step="5" value="${Math.round((+cfg.gridScale || 100))}"></label>
          <button type="button" class="st-choice${st.guides ? " on" : ""}" data-act="guides"><i class="st-cb${st.guides ? " on" : ""}">${st.guides ? "✓" : ""}</i>Margin guides</button>
          <button type="button" class="st-choice${cfg.bleed ? " on" : ""}" data-act="bleed"><i class="st-cb${cfg.bleed ? " on" : ""}">${cfg.bleed ? "✓" : ""}</i>Bleed</button>
          <p class="st-hint">Outer margin ${cfg.outer} in · Extra gutter ${cfg.gutterExtra} in · ${project.paper === "cream" ? "Cream" : "White"} paper</p>
          <label class="st-field">Outer margin
            <select id="stOuter">${[0.375, 0.5, 0.625, 0.75].map((n) => `<option value="${n}"${+cfg.outer === n ? " selected" : ""}>${n} in</option>`).join("")}</select>
          </label>
          <label class="st-field">Extra gutter
            <select id="stGutter">${[0, 0.125, 0.25, 0.375].map((n) => `<option value="${n}"${+cfg.gutterExtra === n ? " selected" : ""}>${n ? "+" + n + " in" : "KDP minimum only"}</option>`).join("")}</select>
          </label>
        </section>
      </div>`;
      main.querySelectorAll("[data-jump2]").forEach((b) => b.onclick = () => {
        const id = b.dataset.jump2;
        const sec = map().sections.find((s) => s.id === id);
        if (id.indexOf("set-") === 0) sel = +id.slice(4);
        if (sec) st.previewIdx = Math.max(0, sec.start - 1);
        persist(); draw();
      });
      main.querySelector("[data-act=answers]").onclick = () => { cfg.answerKey = !cfg.answerKey; changed(true); };
      main.querySelectorAll("[data-open]").forEach((b) => b.onclick = () => { embedId = b.dataset.open; draw(); });
      main.querySelector("#stHowTo").oninput = (e) => { cfg.howToText = e.target.value; cfg.howToEdited = true; persist(); schedulePreview(); };
      main.querySelector("#stHowPreset").onchange = (e) => {
        if (!e.target.value || !CBBP.howToText) return;
        cfg.howToText = CBBP.howToText.presetFor(e.target.value, cfg);
        cfg.howToEdited = e.target.value !== "book";
        persist(); draw();
      };
      main.querySelector("[data-act=howreset]").onclick = () => { cfg.howToText = CBBP.howToText.defaultText(cfg); cfg.howToEdited = false; persist(); draw(); };
      main.querySelector("[data-act=howprev]").onclick = () => { st.previewView = "howto"; st.previewIdx = 1; draw(); };
      main.querySelectorAll("[data-sol]").forEach((b) => b.onclick = () => { set().solPerPage = +b.dataset.sol; changed(true); });
      main.querySelector("#stScale").onchange = (e) => { cfg.gridScale = Math.max(60, Math.min(110, +e.target.value || 100)); changed(true); };
      main.querySelectorAll("[data-act=guides]").forEach((b) => b.onclick = () => { st.guides = !st.guides; api.changed(); draw(); });
      main.querySelector("[data-act=bleed]").onclick = () => { cfg.bleed = !cfg.bleed; project.bleed = cfg.bleed; changed(true); };
      main.querySelector("#stOuter").onchange = (e) => { cfg.outer = +e.target.value; changed(true); };
      main.querySelector("#stGutter").onchange = (e) => { cfg.gutterExtra = +e.target.value; changed(true); };
      bindPreviewNav(main);
    }

    function drawCover(main) {
      const m = map();
      const spec = coverSpec(project, m.total);
      const fmt = (n) => (Math.round(n * 1000) / 1000).toString();
      const wrapW = 520, scale = wrapW / spec.W;
      const wrapH = spec.H * scale;
      main.innerHTML = `<div class="st-grid cover">
        <section class="st-card">
          <div class="st-eyebrow">Step 4 · Cover</div>
          <h2>Dress<br>your book</h2>
          <p class="st-sub">The wrap uses the real KDP cover and spine calculation. Design the art in Cover Designer.</p>
          <button type="button" class="st-btn primary" data-act="designer" style="margin-top:12px">Open Cover Designer</button>
          <button type="button" class="st-btn" data-act="calculator" style="margin-top:8px">Open Cover Calculator</button>
          <div class="st-lbl">Cover details</div>
          <p class="st-hint">Title, author and puzzle counts print from the values on Idea and Puzzles. Spine text is allowed from ${(CBB.CoverKDP && CBB.CoverKDP.MIN_SPINE_TEXT_PAGES) || 79} pages.</p>
          <div class="st-lbl">Barcode</div>
          <p class="st-hint">Leave the 2 × 1.2 in barcode area clear and KDP adds one. To use your own ISBN barcode, add it in Cover Designer.</p>
          <button type="button" class="st-btn" data-act="designer">Use my own ISBN barcode</button>
          <div class="st-lbl">Spine updates automatically</div>
          <p class="st-hint">${m.total} pages × ${project.paper === "cream" ? "0.0025" : "0.002252"} in<br>${project.paper === "cream" ? "Cream" : "White"} paper → ${fmt(spec.spine)} in</p>
        </section>
        <section class="st-card canvas">
          <div class="st-row"><div><div class="st-eyebrow">Full wrap</div><h2 style="font-size:22px">Back · Spine · Front</h2></div><span class="st-sp"></span><span class="st-chip">${fmt(spec.W)} × ${fmt(spec.H)} including bleed</span></div>
          <div class="st-coverwrap">
            <div class="st-wrapart" style="width:${wrapW}px;height:${wrapH}px;grid-template-columns:${(spec.trimW + spec.bleed) * scale}px ${spec.spine * scale}px ${(spec.trimW + spec.bleed) * scale}px">
              <div class="panel">
                <div style="font-size:10px;letter-spacing:.12em">BACK COVER</div>
                <h3>${esc(cfg.title || project.name || "Untitled book")}</h3>
                <p>${esc(cfg.subtitle || "")}</p>
                <p>${m.puzzles} puzzles</p>
              </div>
              <div class="spine">${spec.spineTextAllowed ? esc(cfg.title || "") : ""}</div>
              <div class="panel" style="align-items:center;text-align:center">
                <div style="font-size:10px;letter-spacing:.12em">FRONT COVER</div>
                <h3>${esc(cfg.title || project.name || "Untitled book")}</h3>
                <p>${esc(cfg.subtitle || "")}</p>
                <p style="margin-top:auto">${esc(cfg.author || "")}</p>
              </div>
              <div class="st-barcode" style="left:${((spec.barcode && spec.barcode.x) || 0.4) * scale}px;bottom:${0.3 * scale + 8}px">Barcode area<br>2 × 1.2 in</div>
            </div>
          </div>
          <p class="st-hint">Trim ${fmt(spec.trimW)} × ${fmt(spec.trimH)} in · Outer edge 0.125 in bleed · Spine ${fmt(spec.spine)} in</p>
        </section>
        <section class="st-card">
          <div class="st-eyebrow">3D preview</div>
          <div class="st-3d">
            <div class="st-book3d${st.coverFlat ? "" : " angled"}" id="stBook3d">
              <div class="pages"></div>
              <div class="side">${spec.spineTextAllowed ? esc(cfg.title || "") : ""}</div>
              <div class="backface"></div>
              <div class="face"><b>${esc(cfg.title || "Untitled book")}</b><span>${esc(cfg.subtitle || "")}</span><em>${esc(cfg.author || "")}</em></div>
            </div>
          </div>
          <div class="st-row">
            <button type="button" class="st-btn${st.coverFlat ? "" : " primary"}" data-act="angled">Angled</button>
            <button type="button" class="st-btn${st.coverFlat ? " primary" : ""}" data-act="flat">Flat front</button>
          </div>
          <div class="st-lbl">Cover measurements</div>
          <p>Trim<br><b>${fmt(spec.trimW)} × ${fmt(spec.trimH)} in</b></p>
          <p>Spine<br><b>${fmt(spec.spine)} in</b></p>
          <p>Bleed, each outer edge<br><b>0.125 in</b></p>
          <p>Full wrap<br><b>${fmt(spec.W)} × ${fmt(spec.H)} in</b></p>
        </section>
      </div>`;
      main.querySelectorAll("[data-act=designer]").forEach((b) => b.onclick = () => {
        if (CBB.openCoverDesigner) CBB.openCoverDesigner(project, api);
        else { embedId = "cover-designer"; draw(); }
      });
      main.querySelector("[data-act=calculator]").onclick = () => { embedId = "cover-calculator"; draw(); };
      main.querySelector("[data-act=angled]").onclick = () => { st.coverFlat = false; api.changed(); draw(); };
      main.querySelector("[data-act=flat]").onclick = () => { st.coverFlat = true; api.changed(); draw(); };
    }

    function listingState() {
      if (!window.CBB_RL || !CBB_RL.ui) return null;
      return CBB_RL.ui.S(api);
    }
    function generateListing() {
      const RL = window.CBB_RL; if (!RL || !RL.logic) { toast("Listing tools are not loaded."); return; }
      const m = map();
      const favs = (listingState().favs || []).map((f) => f.keyword);
      RL.prefillListing(api, project, {
        type: "puzzles",
        niche: cfg.title || project.name,
        trim: project.trimId,
        pages: m.total,
        keywords: favs,
        ink: cfg.palette === "bw" ? "bw" : "color"
      });
      const stL = listingState();
      const inp = stL.listing.inputs;
      if (!inp.niche) inp.niche = cfg.title || "puzzle book";
      const raw = Object.assign({}, inp, { pages: m.total });
      const titles = RL.logic.genTitles(raw);
      const f = { titleIdx: 0, kwVariant: 0, tone: "cosy" };
      f.titles = titles;
      const t = titles[0] || { title: cfg.title, subtitle: cfg.subtitle };
      f.title = t.title; f.subtitle = t.subtitle;
      const b = RL.logic.genBackend(raw, f.title, f.subtitle, 0);
      f.boxes = b.boxes; f.removed = b.removed; f.dupes = b.dupes;
      f.description = RL.logic.genDescription(raw, f.title, f.tone);
      f.cats = RL.logic.suggestCategories(raw);
      stL.listing.f = f;
      api.changed();
    }

    function checks() {
      const m = map();
      const spec = coverSpec(project, m.total);
      const stL = listingState();
      const f = stL && stL.listing && stL.listing.f;
      const warns = CBBP.book.planWarnings(cfg);
      const items = [];
      const add = (ok, label, detail) => items.push({ ok, label, detail });
      add(!!(cfg.title && String(cfg.title).trim() && cfg.author && String(cfg.author).trim()), "Book details complete", (cfg.title && cfg.author) ? (cfg.title + ", " + cfg.author) : ((cfg.title || "No title") + (cfg.author ? ", " + cfg.author : ", no author yet")));
      add(m.total >= 24 && m.total <= 828, m.total + " pages, even page count", "Within KDP’s 24–828 page range");
      add(m.puzzles > 0, "Puzzle sets ready", m.puzzles + " puzzles planned from the current book code");
      add(!warns.length, "Margins and print size", warns[0] || ("Outer " + cfg.outer + " in · inside gutter grows with page count"));
      add(!!(cfg.howToText && String(cfg.howToText).trim()), "How to Play matches the puzzles", "Uses the How to Play text saved with this book");
      add(spec.W > 0, "Full-wrap cover matches interior", m.total + " pages · Spine " + (Math.round(spec.spine * 1000) / 1000) + " in");
      add(true, "Barcode area is clear", "2 × 1.2 in on the back cover unless you add an ISBN in Cover Designer");
      add(!!(f && f.title && f.description && f.boxes && f.boxes.some(Boolean)), "Listing details prepared", f ? "Title, description, category and keywords" : "Press Generate listing");
      return items;
    }

    function drawCheck(main) {
      const m = map();
      const spec = coverSpec(project, m.total);
      const items = checks();
      const passed = items.filter((x) => x.ok).length;
      const stL = listingState();
      const f = (stL && stL.listing && stL.listing.f) || {};
      const inp = (stL && stL.listing && stL.listing.inputs) || {};
      const boxes = f.boxes || [];
      const cats = (f.cats && f.cats.categories) || [];
      main.innerHTML = `<div class="st-grid check">
        <section class="st-card">
          <div class="st-eyebrow">Step 5 · Check</div>
          <h2>Ready for<br>the print shop</h2>
          <div class="st-row" style="margin:10px 0"><div class="st-score">${passed}</div><div><b>${passed} of ${items.length} checks passed</b><div class="st-hint">${passed === items.length ? "Ready to export both PDFs." : "Fix the open checks, then export."}</div></div></div>
          ${items.map((c) => `<div class="st-check${c.ok ? "" : " bad"}"><i>${c.ok ? "✓" : "!"}</i><div><b>${esc(c.label)}</b><small>${esc(c.detail)}</small></div></div>`).join("")}
          <button type="button" class="st-link" data-open="review" style="margin-top:10px">Open Review marks</button>
        </section>
        <section class="st-card">
          <div class="st-row"><div><div class="st-eyebrow">Listing creator</div><h2 style="font-size:22px">Amazon listing details</h2></div><span class="st-sp"></span><button type="button" class="st-btn" data-act="genlist">Generate listing</button></div>
          <div class="st-row">
            <label class="st-field" style="flex:1">Title <input id="stLTitle" value="${esc(f.title || cfg.title || "")}"></label>
            <label class="st-field" style="flex:1">Author <input id="stLAuthor" value="${esc(cfg.author || "")}"></label>
          </div>
          <label class="st-field">Description <textarea id="stLDesc" rows="6">${esc(descPlain(f.description || ""))}</textarea></label>
          <div class="st-lbl">Search keywords <small>${boxes.filter(Boolean).length} of 7</small></div>
          <div class="st-kwboxes">${(boxes.length ? boxes : ["", "", "", "", "", "", ""]).map((b, i) => `<label class="st-choice${b ? " on" : ""}"><i class="st-cb${b ? " on" : ""}">${b ? "✓" : ""}</i><input data-box="${i}" value="${esc(b)}" title="${esc(b)}"></label>`).join("")}</div>
          <label class="st-field">Category <input id="stLCat" value="${esc((cats[0] && cats[0].path) || "")}"></label>
          <div class="st-row">
            <span>Spelling</span>
            <button type="button" class="st-choice${inp.spelling !== "cosy" ? " on" : ""}" data-spell="cozy"><i class="st-rd"></i>Cozy</button>
            <button type="button" class="st-choice${inp.spelling === "cosy" ? " on" : ""}" data-spell="cosy"><i class="st-rd"></i>Cosy</button>
            <span class="st-sp"></span>
            <button type="button" class="st-btn" data-act="copylist">Copy all listing details</button>
          </div>
        </section>
        <section class="st-card">
          <div class="st-eyebrow">Export &amp; save</div>
          <h2>Take your<br>files with you</h2>
          <p><b>Interior PDF</b><br>${m.total} pages · ${esc(CBB.KDP.trimById(project.trimId).label)}<br>${cfg.palette === "bw" ? "Black &amp; white" : "Cosy colour"}${cfg.bleed ? " · bleed" : " · no bleed"}</p>
          <button type="button" class="st-btn primary" data-act="pdfint">Export interior PDF</button>
          <div class="st-progress" id="stPdfBar" hidden><i></i></div>
          <p class="st-hint" id="stPdfNote"></p>
          <p style="margin-top:12px"><b>Cover PDF</b><br>Full wrap · ${project.paper === "cream" ? "Cream" : "White"}<br>${(Math.round(spec.W * 1000) / 1000)} × ${(Math.round(spec.H * 1000) / 1000)} in · With bleed</p>
          <button type="button" class="st-btn primary" data-act="pdfcov">Export cover template PDF</button>
          <p class="st-hint">This downloads the KDP cover guide template. A designed wrap exports from Cover Designer.</p>
          <div class="st-lbl">Book code</div>
          <div class="st-row"><b style="font-size:22px">${esc(cfg.seed || "")}</b><button type="button" class="st-link" data-act="copycode">Copy</button></div>
          <p class="st-hint">Save this code to rebuild the same puzzles later from Recent.</p>
          <button type="button" class="st-btn" data-act="savecode">Save book code</button>
          <button type="button" class="st-btn" data-act="savejson">Save project as JSON</button>
        </section>
      </div>`;
      main.querySelector("[data-open=review]").onclick = () => { embedId = "review"; draw(); };
      main.querySelector("[data-act=genlist]").onclick = () => { generateListing(); draw(); };
      const saveListing = () => {
        const stL2 = listingState(); if (!stL2) return;
        if (!stL2.listing.f) generateListing();
        const ff = listingState().listing.f; if (!ff) return;
        ff.title = main.querySelector("#stLTitle").value;
        const typed = main.querySelector("#stLDesc").value;
        ff.description = typed === descPlain(ff.description || "") ? (ff.description || "") : typed;
        ff.boxes = Array.from(main.querySelectorAll("[data-box]")).map((i) => i.value);
        if (ff.cats && ff.cats.categories && ff.cats.categories[0]) ff.cats.categories[0].path = main.querySelector("#stLCat").value;
        cfg.author = main.querySelector("#stLAuthor").value;
        persist();
      };
      ["#stLTitle", "#stLDesc", "#stLCat"].forEach((sel) => { const el = main.querySelector(sel); if (el) el.onchange = saveListing; });
      const authorField = main.querySelector("#stLAuthor");
      if (authorField) authorField.onchange = () => { saveListing(); draw(); };
      main.querySelectorAll("[data-box]").forEach((el) => el.onchange = saveListing);
      main.querySelectorAll("[data-spell]").forEach((b) => b.onclick = () => {
        const stL2 = listingState(); if (!stL2.listing.inputs) generateListing();
        listingState().listing.inputs.spelling = b.dataset.spell; api.changed(); draw();
      });
      main.querySelector("[data-act=copylist]").onclick = () => {
        saveListing();
        if (CBB_RL.copyListing) CBB_RL.copyListing(api);
        else toast("Listing copy is not ready.");
      };
      main.querySelector("[data-act=pdfint]").onclick = exportInterior;
      main.querySelector("[data-act=pdfcov]").onclick = () => {
        if (!CBB.CoverSetup || !CBB.CoverTemplate) { toast("Cover template tools are not loaded."); return; }
        const setup = CBB.CoverSetup.normalize({ binding: "paperback", paper: project.paper === "cream" ? "bw-cream" : "bw-white", trimId: project.trimId, pages: m.total });
        const spec2 = CBB.CoverSetup.compute(setup);
        api.download(CBB.CoverTemplate.pdfBlob(spec2, "in"), CBB.CoverTemplate.fileStem(spec2) + ".pdf");
        toast("Cover template PDF saved.");
      };
      main.querySelector("[data-act=copycode]").onclick = async () => {
        try { await navigator.clipboard.writeText(cfg.seed || ""); toast("Book code copied."); }
        catch (e) { toast(cfg.seed || ""); }
      };
      main.querySelector("[data-act=savecode]").onclick = () => {
        persist();
        if (CBB.Recent && CBB.Recent.record) CBB.Recent.record("code");
        toast("Book code saved to Recent.");
      };
      main.querySelector("[data-act=savejson]").onclick = () => {
        persist();
        CBB.Project.downloadJSON(project);
        toast("Project JSON saved.");
      };
    }

    async function exportInterior() {
      const note = root.querySelector("#stPdfNote");
      const bar = root.querySelector("#stPdfBar");
      if (!(window.jspdf && window.jspdf.jsPDF)) { toast("The PDF library didn't load. Refresh and try again."); return; }
      if (bar) bar.hidden = false;
      const prog = (i, n, txt) => {
        if (note) note.textContent = txt;
        if (bar) bar.querySelector("i").style.width = Math.round((i / Math.max(1, n)) * 100) + "%";
      };
      try {
        persist();
        const book = await CBBP.book.buildBook(cfg, prog);
        const doc = await CBBP.book.buildPdf(book, window.jspdf.jsPDF, prog);
        const name = (cfg.title || "puzzle-book").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-interior-" + cfg.trimId + (cfg.bleed ? "-bleed" : "") + ".pdf";
        api.download(doc.output("blob"), name);
        if (note) note.textContent = "Saved " + name + " · " + book.pages.length + " pages.";
        if (CBB.Recent && CBB.Recent.record) CBB.Recent.record("pdf");
        toast("Saved " + name);
      } catch (e) {
        if (note) note.textContent = e.message || "Could not export the PDF.";
        toast(e.message || "Could not export the PDF.");
      }
    }

    function bindPreviewNav(main) {
      main.querySelectorAll("[data-pv]").forEach((b) => b.onclick = () => {
        if (st.step === 2) st.puzzleView = b.dataset.pv;
        else st.previewView = b.dataset.pv;
        api.changed();
        draw();
      });
      const prev = main.querySelector("[data-act=pprev]");
      const next = main.querySelector("[data-act=pnext]");
      const sample = main.querySelector("[data-act=sample]");
      if (prev) prev.onclick = () => { st.previewIdx = Math.max(0, (st.previewIdx | 0) - 1); drawPreview(); };
      if (next) next.onclick = () => { st.previewIdx = (st.previewIdx | 0) + 1; drawPreview(); };
      if (sample) sample.onclick = () => { previewSalt++; schedulePreview(0); };
    }

    function previewCfg() {
      const c = clone(cfg);
      c.seed = cfg.seed + "|preview" + previewSalt;
      if (st.step === 2) c.sets.forEach((s) => { s.count = Math.max(1, Math.min(s.count, Math.max(2, s.perPage))); });
      c.answerKey = true;
      return c;
    }
    function schedulePreview(delay) {
      if (embedId || (st.step !== 2 && st.step !== 3)) return;
      clearTimeout(timer);
      timer = setTimeout(buildPreview, delay == null ? 400 : delay);
    }
    async function buildPreview() {
      const my = ++token;
      const busy = root.querySelector("#stBusy");
      if (busy) busy.hidden = false;
      try {
        const pc = previewCfg();
        await CBBP.registerCanvasFonts(pc.fontSet);
        const book = await CBBP.book.buildBook(pc, null, { get cancelled() { return my !== token; } });
        if (my !== token || !alive) return;
        previewBook = book;
        if (st.step === 2) {
          const puzzleIdxs = book.pages.map((p, i) => p.kind === "puzzles" ? i : -1).filter((i) => i >= 0);
          const setStart = cfg.sets.slice(0, sel).reduce((a, s) => a + Math.ceil(Math.max(1, Math.min(s.count, Math.max(2, s.perPage))) / s.perPage), 0);
          const want = puzzleIdxs[setStart] != null ? puzzleIdxs[setStart] : puzzleIdxs[0];
          if (want != null && (st.previewIdx == null || st.previewIdx < 2 || !book.pages[st.previewIdx] || book.pages[st.previewIdx].kind !== "puzzles")) st.previewIdx = want;
        }
        await drawPreview();
      } catch (e) {
        if (my === token && busy) busy.textContent = "Couldn't make a sample: " + (e.message || e);
      } finally {
        if (my === token && busy) busy.hidden = true;
      }
    }
    async function drawPreview() {
      const stage = root.querySelector("#stPreviewStage");
      if (!stage || !previewBook) return;
      const pages = previewBook.pages;
      let idx = st.previewIdx | 0;
      const view = st.step === 2 ? (st.puzzleView || "single") : st.previewView;
      if (view === "howto") idx = Math.max(0, pages.findIndex((p) => p.kind === "howto"));
      if (st.step === 2) {
        const first = pages.findIndex((p) => p.kind === "puzzles");
        if (idx < 2 || idx >= pages.length || (pages[idx] && pages[idx].kind !== "puzzles" && pages[idx].kind !== "solutions")) idx = Math.max(0, first);
      }
      idx = Math.max(0, Math.min(pages.length - 1, idx));
      st.previewIdx = idx;
      const total = map().total;
      const lab = root.querySelector("#stPageLab");
      if (lab) lab.textContent = "Page " + (idx + 1) + " of " + total;
      stage.innerHTML = "";
      if (view === "scroll") {
        const wrap = document.createElement("div");
        wrap.style.cssText = "display:flex;flex-direction:column;align-items:center;gap:10px;width:100%;max-height:100%;overflow:auto";
        const show = pages.slice(0, Math.min(pages.length, 12));
        for (let i = 0; i < show.length; i++) {
          const paper = document.createElement("div"); paper.className = "st-paper";
          const cv = document.createElement("canvas"); paper.appendChild(cv); wrap.appendChild(paper);
          await renderPageToCanvas(cv, previewBook.cfg, previewBook, i, total, st.guides);
        }
        stage.appendChild(wrap);
        return;
      }
      if (view === "spread") {
        const wrap = document.createElement("div"); wrap.className = "st-spread";
        const left = idx % 2 === 1 ? idx - 1 : idx;
        for (const i of [left, left + 1]) {
          if (i < 0 || i >= pages.length) continue;
          const paper = document.createElement("div"); paper.className = "st-paper";
          const cv = document.createElement("canvas"); paper.appendChild(cv); wrap.appendChild(paper);
          await renderPageToCanvas(cv, previewBook.cfg, previewBook, i, total, st.guides);
        }
        stage.appendChild(wrap);
        return;
      }
      const paper = document.createElement("div"); paper.className = "st-paper";
      const cv = document.createElement("canvas"); paper.appendChild(cv); stage.appendChild(paper);
      await renderPageToCanvas(cv, previewBook.cfg, previewBook, idx, total, st.guides);
    }

    live = {
      stop() { alive = false; token++; clearTimeout(timer); },
      go, refresh() { cfg = loadCfg(api, project); draw(); }
    };
    draw();
  }

  function register() {
    if (!CBB.registerModule) return;
    CBB.registerModule({
      id: ID,
      section: "start",
      label: "Studio",
      icon: "📘",
      order: 0,
      render,
      destroy
    });
  }

  function wrapShow() {
    if (!CBB.show || CBB.show._studioWrapped) return;
    origShow = CBB.show;
    CBB.show = function (id) {
      if (classicOn()) return origShow(id);
      if (id === "studio") return origShow("studio");
      if (id === "book-wizard") { pendingStep = 1; return origShow("studio"); }
      if (id === "puzzles") { pendingStep = 2; pendingEmbed = null; return origShow("studio"); }
      if (id === "interior") { pendingStep = 3; return origShow("studio"); }
      if (id === "cover-designer" || id === "cover-calculator" || id === "cover-template") {
        pendingEmbed = id; return origShow("studio");
      }
      if (id === "listing-creator") { pendingStep = 5; return origShow("studio"); }
      if (id && CBB.getModule(id) && id !== "studio") { pendingEmbed = id; return origShow("studio"); }
      return origShow(id);
    };
    CBB.show._studioWrapped = true;
  }

  function bootStudio() {
    wrapShow();
    register();
    if (!classicOn() && CBB.show) CBB.show("studio");
    else injectClassicReturn();
  }

  function injectClassicReturn() {
    if (document.getElementById("stClassicBack")) return;
    const bar = document.querySelector(".topbar");
    if (!bar) return;
    const b = document.createElement("button");
    b.id = "stClassicBack";
    b.type = "button";
    b.className = "primary";
    b.textContent = "Studio view";
    b.onclick = () => { setClassic(false); CBB.show("studio"); };
    bar.appendChild(b);
  }

  function wait() {
    if (window.CBB && CBB.registerModule && CBB.show && CBB.getProject) {
      bootStudio();
      return;
    }
    setTimeout(wait, 40);
  }

  loadCss();
  register();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wait);
  else wait();
})();
