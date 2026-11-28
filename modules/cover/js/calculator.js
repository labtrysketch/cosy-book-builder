/* Cover Calculator: KDP-style cover size calculator with a downloadable PDF + PNG template. */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  const ID = "cover-calculator";

  function mapInterior(project, state) {
    const API = CBB.__api || {};
    try {
      const pages = API.Builder ? API.Builder.pageCount(project.sections) : 0;
      if (pages) state.pages = pages;
      const t = CBB.CoverKDP.trimById(project.trimId);
      if (t && !(state.binding === "hardcover" && !CBB.CoverKDP.HC_TRIMS.includes(t.id))) state.trimId = t.id;
      state.paper = project.paper === "cream" ? "bw-cream" : (CBB.CoverKDP.paperById(state.paper).color ? state.paper : "bw-white");
    } catch (e) { /* ignore */ }
  }

  function render(container, project, api) {
    CBB.__api = api;
    const KK = CBB.CoverKDP, T = CBB.CoverTemplate, S = CBB.CoverSetup;
    const mine = api.moduleData(ID);
    mine.setup = S.normalize(mine.setup || (mine.setup = S.DEFAULT()));
    if (!mine.initDone) { mapInterior(project, mine.setup); mine.initDone = true; }
    const state = mine.setup;

    container.innerHTML = `
      <div class="view cvr cvr-calc">
        <div class="cvr-hero"><h3>🧮 KDP Cover Calculator</h3>
          <p>Works out the full cover size, spine width and a guide template (PDF + PNG) for paperbacks and hardcovers, using KDP's published measurements.</p></div>
        <div class="cvr-split">
          <div>
            <div class="card"><h3>Your book</h3><div id="cvrForm"></div></div>
            <div class="card"><h3>Results</h3><div id="cvrOut"></div>
              <div class="btn-row">
                <button type="button" class="primary" id="cvrPdf">⬇ Template PDF</button>
                <button type="button" class="primary" id="cvrPng">⬇ Template PNG (300 DPI)</button>
              </div>
              <div class="btn-row">
                <button type="button" id="cvrCopy">Copy dimensions</button>
                <button type="button" id="cvrOpen" class="cvr-go">🎨 Open in Cover Designer</button>
              </div>
              <p class="hint" id="cvrErr"></p>
            </div>
          </div>
          <div class="card"><h3>Template preview</h3>
            <div class="preview-wrap"><canvas id="cvrPrev" aria-label="Cover template preview"></canvas></div>
            <ul class="cvr-legend">
              <li><i style="background:#F8C9D4"></i><span id="lgEdge">Bleed</span> and margin: background only, no text</li>
              <li><i style="background:#fff;border:1px solid #0F9D6E"></i>Safe area for text and images</li>
              <li><i style="background:#fff;border:2px solid #111"></i>Trim line (or board edge on a hardcover)</li>
              <li><i style="background:#fff;border:2px dashed #1557C0"></i>Spine folds</li>
              <li><i style="background:#FFE08A;border:1px solid #C9A400"></i>Barcode area 2 × 1.2 in; KDP prints a barcode here if you leave it clear</li>
              <li id="lgHinge" hidden><i style="background:#D9D4F3"></i>Hinge: no text or barcode</li>
            </ul>
            <p class="hint">Check your finished cover in KDP's Print Previewer before you publish. Measurements follow KDP's calculator.</p>
          </div>
        </div>
      </div>`;
    const $ = s => container.querySelector(s);
    let spec = null;

    function row(k, v, sub) { return `<tr><th>${k}</th><td>${v}${sub ? `<small>${sub}</small>` : ""}</td></tr>`; }
    function update() {
      const u = state.units, f = v => KK.fmt(v, u);
      spec = S.compute(state);
      const hc = spec.binding === "hardcover";
      const errs = spec.warnings.filter(w => w.level === "error");
      const rows = [
        row("Full cover (W × H)", `<b>${f(spec.W)} × ${f(spec.H)}</b>`, `${spec.px.W} × ${spec.px.H} px at ${spec.dpi} DPI`),
        row("Spine width", `<b>${f(spec.spine)}</b>`, `${spec.pages} pages × ${spec.perPage} in${hc ? " + " + f(KK.HC.spineAdd) + " case allowance" : ""}`),
        row("Trim size", `${f(spec.trimW)} × ${f(spec.trimH)}`, "each of front and back"),
        hc ? row("Board (visible cover + edge)", `${f(spec.boardW)} × ${f(spec.boardH)}`, "trim + " + f(KK.HC.boardAddW) + " wide, + " + f(KK.HC.boardAddH) + " tall")
           : row("Cover panel with bleed", `${f(spec.trimW + spec.bleed)} × ${f(spec.H)}`, "front or back, spine side has no bleed"),
        hc ? row("Wrap", f(spec.wrap) + " on every edge", "folds round the board and is glued inside") : row("Bleed", f(spec.bleed) + " on the top, bottom and outer edges", "extend the background to the file edge"),
        row("Safe area", f(KK.SAFE) + " inside the " + (hc ? "board" : "trim") + " edge", hc ? "plus the " + f(spec.hinge) + " hinge by the spine" : "and " + f(KK.SAFE) + " from the spine fold"),
        hc ? row("Hinge (no text)", f(spec.hinge) + " each side of the spine") : "",
        row("Spine text", spec.spineTextAllowed ? "OK: " + (spec.spineSafe ? f(spec.spineSafe.w) + " usable width" : "spine too thin") : "<b class='bad'>Not allowed</b>", spec.spineTextAllowed ? "keep " + f(KK.SPINE_TEXT_INSET) + " clear of each fold" : "KDP needs at least " + KK.MIN_SPINE_TEXT_PAGES + " pages"),
        row("Barcode area", f(KK.BARCODE.w) + " × " + f(KK.BARCODE.h), (hc ? "bottom of the back cover, " + f(KK.HC.barcodeFromHinge) + " from the hinge, " + f(KK.HC.barcodeAboveBoard) + " above the board edge" : "bottom of the back cover, " + f(KK.BARCODE.fromSpine) + " from the spine and " + f(KK.BARCODE.fromBottom) + " above the trim") + (spec.rtl ? " (back is on the right)" : ""))
      ];
      const xs = [
        ["Back panel starts", spec.back.x], ["Spine left fold", spec.spineRect.x], ["Spine right fold", spec.spineRect.x + spec.spine], ["Front panel ends", spec.front.x + spec.front.w]
      ].sort((a, b) => a[1] - b[1]).map(a => a[0] + " " + f(a[1]));
      $("#cvrOut").innerHTML = `<table class="cvr-table">${rows.join("")}</table><details><summary>Guide positions from the left edge</summary><p class="hint">${xs.join(" · ")}</p></details>
        ${errs.length ? `<div class="cvr-warn">${errs.map(e => "⚠️ " + e.text).join("<br>")}</div>` : ""}`;
      $("#lgEdge").textContent = hc ? "Wrap" : "Bleed";
      $("#lgHinge").hidden = !hc;
      T.paintPreview($("#cvrPrev"), spec, 640, u);
      $("#cvrErr").textContent = "";
      api.changed();
    }
    const form = CBB.CoverSetup.build($("#cvrForm"), state, update, {
      interiorBtn: (st, emit) => { mapInterior(project, st); emit(); api.toast("Used your Interior page count and trim."); }
    });
    update();

    const dl = async (kind) => {
      try {
        const u = state.units; const stem = T.fileStem(spec);
        if (kind === "pdf") api.download(T.pdfBlob(spec, u), stem + ".pdf");
        else api.download(await T.pngBlob(spec, u), stem + "-300dpi.png");
        api.toast(kind === "pdf" ? "Template PDF downloaded." : "Template PNG downloaded.");
      } catch (e) { $("#cvrErr").textContent = "Could not build the template: " + e.message; }
    };
    $("#cvrPdf").addEventListener("click", () => dl("pdf"));
    $("#cvrPng").addEventListener("click", () => dl("png"));
    $("#cvrCopy").addEventListener("click", async () => {
      const u = state.units, f = v => KK.fmt(v, u);
      const text = `${T.caption(spec, u)}\nSpine ${f(spec.spine)} · ${spec.px.W} × ${spec.px.H} px at 300 DPI`;
      try { await navigator.clipboard.writeText(text); api.toast("Copied."); } catch (e) { api.toast(text); }
    });
    $("#cvrOpen").addEventListener("click", () => {
      const d = api.moduleData("cover-designer");
      d.pendingSetup = JSON.parse(JSON.stringify(state));
      api.changed();
      api.navigate("cover-designer");
    });
  }

  function register() {
    CBB.registerModule({
      id: ID, section: "create", label: "Cover Calculator", icon: "🧮", order: 28,
      render
    });
  }
  CBB.CoverCalculator = { register, render, ID };
})();
