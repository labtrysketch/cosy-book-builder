/* Book Wizard — guided 7-step flow. Reuses research, interiors, cover, listing APIs. */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  const ID = "book-wizard";
  const MIN = (CBB.KDP && CBB.KDP.MIN_PAGES) || 24;
  const BOOK_TYPES = [
    { id: "lined", label: "Lined / journal notebook", hint: "A basic interior: lined, blank, dot grid or graph pages.", icon: "📓", module: "interior", open: "Open page builder" },
    { id: "tangent", label: "Tangent template book", hint: "Build the interior from your Tangent Library templates.", icon: "📚", module: "tangent-library", open: "Open Tangent Library" },
    { id: "colouring", label: "Colouring book", hint: "Clean up pictures and assemble a colouring interior.", icon: "🎨", module: "colouring", open: "Open Colouring Book Maker" },
    { id: "svgbook", label: "SVG artboard book", hint: "Drop in SVGs or a folder, arrange them as pages, edit them, then export a vector PDF.", icon: "📐", module: "svgpages", open: "Open Artboards" },
    { id: "puzzles", label: "Puzzle book", hint: "Generate a puzzle paperback interior.", icon: "🧩", module: "puzzles", open: "Open Puzzles", optional: true }
  ];
  const STEPS = [
    { id: "type", label: "Type" },
    { id: "size", label: "Size" },
    { id: "interior", label: "Interior" },
    { id: "keywords", label: "Title & keywords", optional: true },   /* optional, and after the interior: it never blocks building pages */
    { id: "cover", label: "Cover" },
    { id: "listing", label: "Listing" },
    { id: "finish", label: "Finish" }
  ];
  const LISTING_TYPE = { lined: "lined", tangent: "lined", colouring: "coloring", svgbook: "coloring", puzzles: "sudoku" };

  let cssOnce = false, poll = 0, mount = null, ctx = null;

  function loadCss() {
    if (cssOnce) return;
    cssOnce = true;
    const l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = "modules/wizard/wizard.css";
    document.head.appendChild(l);
  }

  function W(api) {
    const d = api.moduleData(ID);
    if (d.step == null) d.step = 1;
    if (!d.bookType) d.bookType = "lined";
    if (d.niche == null) d.niche = "";
    d.exportedInterior = !!d.exportedInterior;
    d.exportedCover = !!d.exportedCover;
    d.listingCopied = !!d.listingCopied;
    return d;
  }

  function typ(id) { return BOOK_TYPES.find((t) => t.id === id) || BOOK_TYPES[0]; }

  function puzzlesReady() { return !!(CBB.getModule && CBB.getModule("puzzles")); }

  function visibleTypes() {
    return BOOK_TYPES.filter((t) => !t.optional || puzzlesReady());
  }

  function favKeywords(api) {
    try {
      const st = (window.CBB_RL && CBB_RL.ui) ? CBB_RL.ui.S(api) : api.moduleData("research");
      return (st.favs || []).map((f) => f.keyword || f).filter(Boolean);
    } catch (e) { return []; }
  }

  function pageCount(project, api, bookType) {
    let n = 0;
    try { n = CBB.Builder && CBB.Builder.pageCount(project.sections || []) || 0; } catch (e) { n = 0; }
    if (bookType === "colouring" && CBB.ColouringBuild) {
      try {
        const st = api.moduleData("colouring");
        CBB.ColouringBuild.mergeSettings(st);
        const specs = CBB.ColouringBuild.specs(project, st);
        if (specs && specs.length) n = Math.max(n, specs.length);
      } catch (e) { /* ignore */ }
    }
    if (bookType === "svgbook" && CBB.SvgPagesExport) {
      try {
        const sp = project.data && project.data.svgpages;
        if (sp && sp.pages && sp.pages.length) n = Math.max(n, CBB.SvgPagesExport.layout(project, sp).count);
      } catch (e) { /* ignore */ }
    }
    if (bookType === "puzzles") {
      try {
        const md = api.moduleData("puzzles");
        if (md.pageCount) n = Math.max(n, md.pageCount | 0);
        else if (md.cfg && window.CBBP && CBBP.book && CBBP.book.estimatePages) n = Math.max(n, CBBP.book.estimatePages(md.cfg));
      } catch (e) { /* ignore */ }
    }
    return n;
  }

  function interiorReady(project, api, bookType) { return pageCount(project, api, bookType) >= MIN; }

  function listingHealth(api, project) {
    try { return window.CBB_RL && CBB_RL.listingHealth ? CBB_RL.listingHealth(api, project) : null; } catch (e) { return null; }
  }

  function healthGreen(hc) { return !!(hc && (!hc.checks || !hc.checks.some((c) => c.level === "bad"))); }

  function fmtIn(n) { return (Math.round(n * 1000) / 1000).toFixed(3).replace(/0+$/, "").replace(/\.$/, "") + " in"; }

  function coverSpec(project, pages) {
    const K = CBB.KDP;
    if (!K) return null;
    const trim = K.trimById(project.trimId);
    const size = K.coverSize(trim, Math.max(pages, MIN), project.paper);
    return { trim, size, pages: Math.max(pages, MIN) };
  }

  function paperInk(project) { return "bw"; }

  function prefill(api, project, w) {
    if (!window.CBB_RL || !CBB_RL.prefillListing) return;
    CBB_RL.prefillListing(api, project, {
      type: w.bookType,
      niche: w.niche || ((project.name && project.name !== "Untitled book") ? project.name : ""),
      trim: project.trimId,
      pages: pageCount(project, api, w.bookType) || "",
      keywords: favKeywords(api),
      ink: paperInk(project)
    });
  }

  function seedKeywords(api, niche) {
    if (!niche || !window.CBB_RL || !CBB_RL.ui) return;
    try {
      const st = CBB_RL.ui.S(api);
      st.kw = st.kw || {};
      if (!st.kw.seed) { st.kw.seed = niche; CBB_RL.ui.save(api); }
    } catch (e) { /* ignore */ }
  }

  function el(html) {
    const d = document.createElement("div");
    d.innerHTML = html.trim();
    return d.firstElementChild;
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function render(container, project, api) {
    loadCss();
    clearInterval(poll); poll = 0;
    mount = container; ctx = { project, api };
    const w = W(api);
    if (w.step < 1) w.step = 1;
    if (w.step > STEPS.length) w.step = STEPS.length;
    const step = w.step;
    const pct = Math.round((step - 1) / (STEPS.length - 1) * 100);
    container.innerHTML = "";
    const root = el(`<div class="view cbb-wiz"></div>`);
    const prog = el(`<div class="cbb-wiz-prog" role="navigation" aria-label="Wizard steps"></div>`);
    STEPS.forEach((s, i) => {
      const n = i + 1;
      const cls = n === step ? "on" : n < step ? "done" : "";
      const item = el(`<div class="cbb-wiz-step ${cls}" data-goto="${n}" title="${esc(s.label)}"><span class="cbb-wiz-dot">${n < step ? "✓" : n}</span><span class="cbb-wiz-lab">${esc(s.label)}${s.optional ? " <small>(optional)</small>" : ""}</span></div>`);
      prog.appendChild(item);
      if (i < STEPS.length - 1) prog.appendChild(el(`<div class="cbb-wiz-line"></div>`));
    });
    const bar = el(`<div class="cbb-wiz-bar" aria-hidden="true"><i style="width:${pct}%"></i></div>`);
    const body = el(`<div class="cbb-wiz-body"></div>`);
    const foot = el(`<div class="cbb-wiz-foot"></div>`);
    root.append(prog, bar, body, foot);
    container.appendChild(root);

    const go = (n) => {
      w.step = Math.max(1, Math.min(STEPS.length, n));
      api.changed();
      try { if (CBB.Project && CBB.Project.saveLocal) CBB.Project.saveLocal(project); } catch (e) { /* ignore */ }
      render(container, project, api);
    };
    prog.addEventListener("click", (e) => {
      const t = e.target.closest("[data-goto]");
      if (!t) return;
      const n = +t.dataset.goto;
      if (n >= 1 && n <= step) go(n);
    });

    drawStep(body, foot, { project, api, w, step, go, container });
  }

  function drawStep(body, foot, ctx2) {
    const { project, api, w, step, go, container } = ctx2;
    body.innerHTML = "";
    foot.innerHTML = "";
    const sid = (STEPS[step - 1] || {}).id;
    if (sid === "type") stepType(body, project, api, w);
    else if (sid === "keywords") stepKeywords(body, project, api, w);
    else if (sid === "size") stepSize(body, project, api, w);
    else if (sid === "interior") stepInterior(body, project, api, w);
    else if (sid === "cover") stepCover(body, project, api, w);
    else if (sid === "listing") stepListing(body, project, api, w);
    else stepFinish(body, project, api, w);

    const back = el(`<button type="button" class="btn" data-act="back"${step === 1 ? " disabled" : ""}>Back</button>`);
    const hint = el(`<div class="grow mute"></div>`);
    let nextLabel = step === STEPS.length ? "Stay here" : "Next";
    let nextDisabled = false;
    let extra = "";
    if (sid === "interior" && !interiorReady(project, api, w.bookType)) {
      nextLabel = "Done, next";
      nextDisabled = true;
      extra = `<button type="button" class="btn ghost" data-act="anyway">Continue anyway</button>`;
      hint.textContent = `Add at least ${MIN} pages, then press Done, next. Your place is saved.`;
    } else if (sid === "interior") {
      nextLabel = "Done, next";
      hint.textContent = "Interior meets KDP’s 24-page minimum.";
    } else if (step === STEPS.length) {
      nextDisabled = true;
    }
    if (sid === "keywords") {
      extra = `<button type="button" class="btn ghost" data-act="anyway">Skip for now</button>`;
      hint.textContent = "Optional. Your title may change once the interior is done. Skip any time and come back later.";
    }
    const next = el(`<button type="button" class="btn primary" data-act="next"${nextDisabled ? " disabled" : ""}>${esc(nextLabel)}</button>`);
    foot.append(back);
    if (extra) foot.append(el(extra));
    foot.append(hint, next);

    foot.addEventListener("click", (e) => {
      const b = e.target.closest("[data-act]");
      if (!b) return;
      if (b.dataset.act === "back") go(step - 1);
      if (b.dataset.act === "next" && step < STEPS.length) {
        if (step === 1 && !(project.name || "").trim()) { project.name = "Untitled book"; api.changed(); }
                go(step + 1);
      }
      if (b.dataset.act === "anyway") go(step + 1);
    });

    if (step === 1 && typ(w.bookType).optional && !puzzlesReady()) {
      // If a previous session picked puzzles but the module is not loaded, wait briefly then refresh the cards.
      waitForPuzzles(container, project, api);
    }
  }

  function waitForPuzzles(container, project, api) {
    let n = 0;
    clearInterval(poll);
    poll = setInterval(() => {
      n++;
      if (puzzlesReady()) { clearInterval(poll); poll = 0; if (mount === container) render(container, project, api); }
      else if (n > 20) { clearInterval(poll); poll = 0; }
    }, 200);
  }

  function stepType(body, project, api, w) {
    const types = visibleTypes();
    const cards = types.map((t) =>
      `<button type="button" class="cbb-wiz-type${w.bookType === t.id ? " on" : ""}" data-type="${t.id}">
        <span class="ico">${t.icon}</span><b>${esc(t.label)}</b><span>${esc(t.hint)}</span>
      </button>`
    ).join("");
    body.appendChild(el(`<div>
      <h2>What are you making?</h2>
      <p class="lead">Pick a book type and give it a name. You can change this later — the wizard remembers where you left off.</p>
      <label class="cbb-wiz-field">Working name (optional, you can rename it later)
        <input type="text" id="wizName" maxlength="120" placeholder="e.g. Cosy Frog Journal" value="${esc(project.name || "")}">
      </label>
      <div class="cbb-wiz-types">${cards}</div>
      ${!puzzlesReady() ? `<p class="hint">Puzzle book will appear here once the Puzzles module has finished loading.</p>` : ""}
    </div>`));
    body.querySelector("#wizName").addEventListener("input", (e) => { project.name = e.target.value; api.changed(); });
    body.querySelector(".cbb-wiz-types").addEventListener("click", (e) => {
      const b = e.target.closest("[data-type]");
      if (!b) return;
      w.bookType = b.dataset.type;
      api.changed();
      body.querySelectorAll(".cbb-wiz-type").forEach((el2) => el2.classList.toggle("on", el2.dataset.type === w.bookType));
    });
    if (!puzzlesReady()) waitForPuzzles(mount, project, api);
  }

  function stepKeywords(body, project, api, w) {
    if (w.niche) seedKeywords(api, w.niche);
    const stars = favKeywords(api);
    const wrap = el(`<div>
      <h2>Niche &amp; keywords</h2>
      <p class="lead">Describe the niche, then find keywords. Star the ones you want to keep — they travel with you into the listing.</p>
      <label class="cbb-wiz-field">Niche / theme
        <input type="text" id="wizNiche" placeholder="e.g. frogs &amp; mushrooms, winter cabin, cats" value="${esc(w.niche)}">
      </label>
      <div class="cbb-wiz-stars" id="wizStars">${stars.length ? stars.map((s) => `<span class="chip">★ ${esc(s)}</span>`).join("") : `<span class="mute">No starred keywords yet.</span>`}</div>
      <div id="wizKw" class="cbb-wiz-kw"></div>
      <p class="hint" style="margin-top:10px"><a href="#keyword-research" id="wizKwLink">Open the full Keywords tab</a> if you would rather work there. Favourites are shared.</p>
    </div>`);
    body.appendChild(wrap);
    const nicheIn = wrap.querySelector("#wizNiche");
    nicheIn.addEventListener("input", (e) => { w.niche = e.target.value; api.changed(); });
    nicheIn.addEventListener("change", () => seedKeywords(api, w.niche));
    wrap.querySelector("#wizKwLink").addEventListener("click", (e) => { e.preventDefault(); api.navigate("keyword-research"); });
    const pane = wrap.querySelector("#wizKw");
    if (window.CBB_RL && CBB_RL.views && CBB_RL.views.renderKeywords) {
      try { CBB_RL.views.renderKeywords(pane, project, api); }
      catch (err) { pane.innerHTML = `<p class="hint">Could not embed the keyword finder. Use the link below.</p>`; }
    } else {
      pane.innerHTML = `<p class="hint">The keyword finder is not loaded. <a href="#keyword-research" class="open-kw">Open Keywords</a>.</p>`;
      pane.querySelector(".open-kw").addEventListener("click", (e) => { e.preventDefault(); api.navigate("keyword-research"); });
    }
  }

  function stepSize(body, project, api, w) {
    const K = CBB.KDP;
    const trims = (K && K.TRIMS) || [];
    const opts = trims.map((t) => `<option value="${esc(t.id)}"${t.id === project.trimId ? " selected" : ""}>${esc(t.label)}</option>`).join("");
    const wrap = el(`<div>
      <h2>Trim, bleed &amp; paper</h2>
      <p class="lead">These are the KDP paperback settings used by every later step (interior, cover size, listing).</p>
      <div class="cbb-wiz-sizes">
        <label class="cbb-wiz-field">Trim size
          <select id="wizTrim">${opts}</select>
        </label>
        <label class="cbb-wiz-field">Paper
          <select id="wizPaper">
            <option value="white"${project.paper === "white" ? " selected" : ""}>White</option>
            <option value="cream"${project.paper === "cream" ? " selected" : ""}>Cream</option>
          </select>
        </label>
      </div>
      <label class="cbb-wiz-field" style="flex-direction:row;align-items:center;gap:8px;font-weight:600">
        <input type="checkbox" id="wizBleed"${project.bleed ? " checked" : ""}> Bleed (artwork goes to the edge — adds 0.125 in)
      </label>
      <p class="hint" id="wizSizeHint"></p>
    </div>`);
    body.appendChild(wrap);
    const hint = wrap.querySelector("#wizSizeHint");
    const sync = () => {
      project.trimId = wrap.querySelector("#wizTrim").value;
      project.paper = wrap.querySelector("#wizPaper").value;
      project.bleed = wrap.querySelector("#wizBleed").checked;
      api.changed();
      const pages = Math.max(pageCount(project, api, w.bookType), MIN);
      const cs = coverSpec(project, pages);
      if (cs) hint.textContent = `For a ${pages}-page book, the full wrap (with bleed) is ${fmtIn(cs.size.w)} × ${fmtIn(cs.size.h)}, including a ${fmtIn(cs.size.spine)} spine.`;
    };
    wrap.querySelector("#wizTrim").addEventListener("change", sync);
    wrap.querySelector("#wizPaper").addEventListener("change", sync);
    wrap.querySelector("#wizBleed").addEventListener("change", sync);
    sync();
  }

  function stepInterior(body, project, api, w) {
    const t = typ(w.bookType);
    const pages = pageCount(project, api, w.bookType);
    const ready = pages >= MIN;
    const missing = CBB.getModule && !CBB.getModule(t.module);
    const wrap = el(`<div>
      <h2>Interior</h2>
      <p class="lead">${esc(t.hint)} Work in ${esc(t.label.replace(/ book$/i, ""))}, then come back — this step stays saved.</p>
      <p><span class="cbb-wiz-status ${ready ? "ok" : "wait"}">${ready ? "Ready" : "Not yet"} · ${pages} page${pages === 1 ? "" : "s"} (KDP minimum is ${MIN})</span></p>
      <p class="btn-row" style="margin-top:14px">
        <button type="button" class="btn primary" data-act="open" ${missing ? "disabled" : ""}>${esc(t.open)}</button>
      </p>
      ${missing ? `<p class="hint">The ${esc(t.open.replace(/^Open /, ""))} module is not available yet.</p>` : `<p class="hint">When the page count is ${MIN} or more, press <b>Done, next</b>. Colouring and puzzle books also count planned pages, even before you add them to Interior.</p>`}
    </div>`);
    body.appendChild(wrap);
    wrap.querySelector("[data-act=open]").addEventListener("click", () => {
      if (t.module === "interior" || CBB.getModule(t.module)) api.navigate(t.module);
      else api.toast("That module is not loaded.");
    });
  }

  function stepCover(body, project, api, w) {
    const pages = pageCount(project, api, w.bookType);
    const cs = coverSpec(project, pages);
    const md = api.moduleData("cover-designer");
    const thumb = md && md.thumb;
    const saved = md && md.savedAt;
    const sizeLine = cs
      ? `${fmtIn(cs.size.w)} × ${fmtIn(cs.size.h)} wrap · ${fmtIn(cs.size.spine)} spine · ${cs.trim.label} · ${Math.max(pages, MIN)} pages · ${project.paper} paper`
      : "Cover size will appear once KDP helpers are loaded.";
    const wrap = el(`<div>
      <h2>Cover</h2>
      <p class="lead">The wrap size is calculated from your trim, page count and paper. Open the Cover Designer with those settings already filled in.</p>
      <p><b>Calculated size:</b> ${esc(sizeLine)}</p>
      ${thumb ? `<img class="cbb-wiz-thumb" alt="Current cover thumbnail" src="${esc(thumb)}">` : (saved ? `<p class="hint">A cover has been started in this project (${new Date(saved).toLocaleString()}). Open the designer to keep editing. A thumbnail appears after the designer autosaves.</p>` : `<p class="hint">No cover saved in this project yet.</p>`)}
      <p class="btn-row"><button type="button" class="btn primary" data-act="open">Open Cover Designer</button></p>
    </div>`);
    body.appendChild(wrap);
    wrap.querySelector("[data-act=open]").addEventListener("click", () => {
      if (typeof CBB.openCoverDesigner === "function") CBB.openCoverDesigner(project, api);
      else api.navigate("cover-designer");
    });
  }

  function stepListing(body, project, api, w) {
    prefill(api, project, w);
    const stars = favKeywords(api);
    const wrap = el(`<div>
      <h2>Listing</h2>
      <p class="lead">The listing creator is prefilled with your book type, niche, starred keywords, trim and page count. Generate it, then check the health score.</p>
      <p class="mute">Type: ${esc(LISTING_TYPE[w.bookType] || w.bookType)} · Niche: ${esc(w.niche || "—")} · Trim: ${esc(project.trimId)} · Pages: ${pageCount(project, api, w.bookType) || "—"} · Stars: ${stars.length ? stars.map(esc).join(", ") : "none yet"}</p>
      <p class="btn-row"><button type="button" class="btn" data-act="open">Open Listing creator</button></p>
      <div id="wizListing" class="cbb-wiz-list"></div>
    </div>`);
    body.appendChild(wrap);
    wrap.querySelector("[data-act=open]").addEventListener("click", () => api.navigate("listing-creator"));
    const pane = wrap.querySelector("#wizListing");
    if (window.CBB_RL && CBB_RL.renderListing) {
      try { CBB_RL.renderListing(pane, project, api); }
      catch (err) { pane.innerHTML = `<p class="hint">Open the Listing creator to finish this step.</p>`; }
    } else if (window.CBB_RL && CBB_RL.views && false) {
      pane.innerHTML = "";
    } else {
      const hc = listingHealth(api, project);
      pane.innerHTML = hc
        ? `<p>Health score: <b>${hc.score}</b>. ${healthGreen(hc) ? "No blockers." : "Fix the ⛔ items in the listing creator."}</p>`
        : `<p class="hint">Generate a listing in the Listing creator to see the health check here.</p>`;
    }
  }

  function stepFinish(body, project, api, w) {
    const hc = listingHealth(api, project);
    const coverMd = api.moduleData("cover-designer");
    if (coverMd && coverMd.exportedPdf) w.exportedCover = true;
    const items = [
      { ok: !!w.exportedInterior, label: "Interior PDF exported", key: "interior" },
      { ok: !!w.exportedCover, label: "Cover PDF exported", key: "cover" },
      { ok: !!w.listingCopied, label: "Listing copied", key: "listing" },
      { ok: healthGreen(hc), label: hc ? `Health checks ${healthGreen(hc) ? "have no blockers" : "need attention"} (score ${hc.score})` : "Health checks (generate a listing first)", key: "health" }
    ];
    const lis = items.map((it) => `<li class="${it.ok ? "ok" : "bad"}"><span class="mark">${it.ok ? "✓" : "○"}</span><div>${esc(it.label)}</div></li>`).join("");
    const wrap = el(`<div>
      <h2>Finish &amp; publish</h2>
      <p class="lead">Tick these off when you are ready to upload to KDP. Downloads use the same exporters as the rest of the app. The KDP link only opens Amazon — nothing is uploaded for you.</p>
      <ul class="cbb-wiz-check">${lis}</ul>
      <p class="btn-row" style="margin-top:14px;display:flex;flex-wrap:wrap;gap:8px">
        <button type="button" class="btn primary" data-act="dl-interior">Download interior PDF</button>
        <button type="button" class="btn" data-act="dl-cover">Download cover PDF</button>
        <button type="button" class="btn" data-act="copy-listing">Copy listing</button>
        <button type="button" class="btn" data-act="dl-listing">Download listing .txt</button>
        <a class="btn primary" href="https://kdp.amazon.com" target="_blank" rel="noopener noreferrer">Publish on KDP</a>
      </p>
      <p class="hint">Cover PDF comes from the Cover Designer. If you have not exported one yet, the button will open the designer so you can.</p>
    </div>`);
    body.appendChild(wrap);
    wrap.addEventListener("click", async (e) => {
      const b = e.target.closest("[data-act]");
      if (!b) return;
      const act = b.dataset.act;
      if (act === "dl-interior") {
        if (!CBB.Export || !CBB.Export.exportPdf) { api.toast("The interior exporter is not ready."); return; }
        try {
          let r;
          if (w.bookType === "svgbook" && CBB.SvgPagesExport && project.data.svgpages && project.data.svgpages.pages.length) {
            const out = await CBB.SvgPagesExport.exportBookPdf(project, project.data.svgpages);
            api.download(out.blob, out.name); r = { name: out.name };
          } else r = await CBB.Export.exportPdf(project);
          w.exportedInterior = true; api.changed();
          api.toast("Saved " + (r && r.name ? r.name : "interior PDF"));
          render(mount, project, api);
        } catch (err) { api.toast(err.message || "Could not export the interior PDF."); }
      }
      if (act === "dl-cover") {
        if (typeof CBB.openCoverDesigner === "function") {
          api.toast("Export the KDP wrap PDF from the Cover Designer.");
          CBB.openCoverDesigner(project, api);
        } else api.navigate("cover-designer");
      }
      if (act === "copy-listing") {
        if (window.CBB_RL && CBB_RL.copyListing && CBB_RL.copyListing(api)) {
          w.listingCopied = true; api.changed(); render(mount, project, api);
        } else api.toast("Generate a listing first, then copy it.");
      }
      if (act === "dl-listing") {
        const text = window.CBB_RL && CBB_RL.listingPlain && CBB_RL.listingPlain(api);
        if (!text) { api.toast("Generate a listing first, then download it."); return; }
        const name = ((project.name || "listing").replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-") || "listing") + "-listing.txt";
        api.download(new Blob([text], { type: "text/plain" }), name);
        w.listingCopied = true; api.changed(); render(mount, project, api);
      }
    });
  }

  function destroy() {
    clearInterval(poll); poll = 0; mount = null; ctx = null;
  }

  function boot() {
    if (!CBB.registerModule) { console.warn("Book Wizard: CBB.registerModule not found"); return; }
    CBB.registerModule({
      id: ID,
      section: "start",
      label: "Book Wizard",
      icon: "🪄",
      order: 1,
      render,
      destroy
    });
  }
  boot();
})();
