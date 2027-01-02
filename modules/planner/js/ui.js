/* Planner Maker screen: pick edition + theme pack, drop in monthly colouring PNGs, preview, download PDFs. */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  const P = (CBB.Planner = CBB.Planner || {});
  const DB = "cbb-planner", STORE = "colouring";
  let root = null, state = null, api = null, pl = null, images = [], pageIx = 0, live = null;

  /* ---- IndexedDB for monthly pictures (key: themeId:month) ---- */
  function db() { return new Promise((res, rej) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(STORE); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
  async function idb(mode, fn) { const d = await db(); return new Promise((res, rej) => { const t = d.transaction(STORE, mode); const q = fn(t.objectStore(STORE)); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }); }
  const putPic = (k, v) => idb("readwrite", s => s.put(v, k));
  const delPic = k => idb("readwrite", s => s.delete(k));
  const getPic = k => idb("readonly", s => s.get(k)).catch(() => null);

  function loadImg(src) { return new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; }); }
  async function toPic(dataUrl, month) {
    const el = await loadImg(dataUrl); if (!el) return null;
    return { el, data: dataUrl, w: el.naturalWidth, h: el.naturalHeight, fmt: dataUrl.startsWith("data:image/jpeg") ? "JPEG" : "PNG", alias: `planner-${state.themeId}-${month}-${dataUrl.length}` };
  }
  /* Keep uploads print-sized (≤ 2400 px on the long side, ~300 dpi for the colouring area) and flattened onto white (no transparency for KDP). */
  function shrink(file) {
    return new Promise(res => {
      const fr = new FileReader();
      fr.onload = async () => {
        const im = await loadImg(fr.result); if (!im) return res(null);
        const k = Math.min(1, 2400 / Math.max(im.naturalWidth, im.naturalHeight));
        const cv = document.createElement("canvas"); cv.width = Math.round(im.naturalWidth * k); cv.height = Math.round(im.naturalHeight * k);
        const cx = cv.getContext("2d"); cx.fillStyle = "#fff"; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(im, 0, 0, cv.width, cv.height);
        res(cv.toDataURL("image/png"));
      };
      fr.readAsDataURL(file);
    });
  }
  async function loadPictures() {
    const th = P.Themes.get(state.themeId);
    images = [];
    for (let m = 0; m < 12; m++) {
      const own = await getPic(`${th.id}:${m}`);
      if (own) { images[m] = await toPic(own, m); if (images[m]) images[m].own = true; continue; }
      const packFile = th.colouring && th.colouring[String(m + 1)];
      if (packFile && th.baseUrl) { const el = await loadImg(th.baseUrl + packFile); if (el) images[m] = { el, data: el, w: el.naturalWidth, h: el.naturalHeight, fmt: "PNG", alias: `pack-${th.id}-${m}` }; }
    }
  }

  const el = (tag, attrs = {}, html = "") => { const e = document.createElement(tag); Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v)); e.innerHTML = html; return e; };
  const $ = sel => root.querySelector(sel);

  function replan() {
    pl = P.Layout.plan({ edition: state.edition, year: state.year, weekStart: state.weekStart });
    pageIx = Math.min(pageIx, pl.pages.length - 1);
    const n = pl.pages.length, K = CBB.KDP, cs = K.coverSize(P.Build.TRIM, n, "white");
    $("#pl-stats").innerHTML = `<b>${n} pages</b> (even, KDP max ${K.MAX_PAGES}) · gutter ${(K.insideMargin(n) + P.Layout.GUTTER_EXTRA).toFixed(3)} in · ` +
      `cover ${cs.w.toFixed(3)} × ${cs.h.toFixed(3)} in · spine ${cs.spine.toFixed(3)} in`;
    const jump = $("#pl-jump"); jump.innerHTML = "";
    pl.pages.forEach((pg, i) => { if (["title", "goals", "pixels", "contacts", "monthHello"].includes(pg.type) && !(pg.type === "contacts" && pg.half)) jump.appendChild(el("option", { value: i }, `p${i + 1} · ${pg.type === "monthHello" ? P.Dates.MONTHS[pg.month] : pg.type}`)); });
    draw();
    if (live) live.refresh({ plan: pl, theme: P.Themes.get(state.themeId), images });
  }
  function draw() {
    const cv = $("#pl-canvas"), s = cv.width / P.Layout.PAGE.w, cx = cv.getContext("2d");
    cx.fillStyle = "#fff"; cx.fillRect(0, 0, cv.width, cv.height);
    P.Layout.renderPage(P.Painters.canvas(cx, s), pl, pageIx, { theme: P.Themes.get(state.themeId), images });
    $("#pl-page").textContent = `Page ${pageIx + 1} of ${pl.pages.length} · ${P.Layout.pageLabel(pl.pages[pageIx])}`;
  }
  function picsGrid() {
    const g = $("#pl-pics"); g.innerHTML = "";
    for (let m = 0; m < 12; m++) {
      const cell = el("div", { class: "pl-pic" });
      const has = images[m];
      cell.appendChild(el("div", { class: "pl-pic-name" }, P.Dates.MONTHS[m].slice(0, 3) + (has ? (has.own ? " ✓" : " (pack)") : "")));
      const inp = el("input", { type: "file", accept: "image/png,image/jpeg", "aria-label": `Colouring picture for ${P.Dates.MONTHS[m]}` });
      inp.onchange = async () => { const f = inp.files[0]; if (!f) return; const d = await shrink(f); if (!d) return api.toast("Could not read that image"); await putPic(`${state.themeId}:${m}`, d); await loadPictures(); picsGrid(); jumpTo(m); if (live) live.refresh({ plan: pl, theme: P.Themes.get(state.themeId), images }); };
      cell.appendChild(inp);
      if (has && has.own) { const b = el("button", { class: "btn ghost", type: "button" }, "Clear"); b.onclick = async () => { await delPic(`${state.themeId}:${m}`); await loadPictures(); picsGrid(); draw(); if (live) live.refresh({ plan: pl, theme: P.Themes.get(state.themeId), images }); }; cell.appendChild(b); }
      g.appendChild(cell);
    }
  }
  function jumpTo(m) { const i = pl.pages.findIndex(p => p.type === "colouring" && p.month === m); if (i >= 0) { pageIx = i; draw(); } }

  function persistPlanner() {
    if (api && api.changed) api.changed();
    const project = CBB.getProject && CBB.getProject();
    if (project && CBB.Project && CBB.Project.saveLocal) CBB.Project.saveLocal(project);
  }
  function appleTouch() {
    const ua = navigator.userAgent || "";
    if (/iP(hone|ad|od)/.test(ua)) return true;
    return navigator.platform === "MacIntel" && (navigator.maxTouchPoints || 0) > 1;
  }
  function fileName(pages, part) {
    return `${state.themeId}-${state.year}-${state.edition}-interior-${pages}p${part ? "-" + part : ""}.pdf`;
  }
  function handOff(blob, name) {
    const file = typeof File === "function" ? new File([blob], name, { type: "application/pdf" }) : null;
    if (appleTouch() && file && navigator.share && navigator.canShare) {
      let can = false;
      try { can = navigator.canShare({ files: [file] }); } catch (e) { can = false; }
      if (can) return navigator.share({ files: [file], title: name }).then(() => "shared").catch((err) => {
        if (err && err.name === "AbortError") return "cancelled";
        return openBlob(blob, name);
      });
    }
    return Promise.resolve(openBlob(blob, name));
  }
  function openBlob(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.rel = "noopener";
    a.target = appleTouch() ? "_blank" : "_self";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    return "downloaded";
  }
  function showReady(blob, name, pages) {
    const box = $("#pl-ready");
    if (!box) return;
    box.hidden = false;
    box.innerHTML = "";
    const note = el("p", { class: "hint" }, `PDF ready: ${pages} pages · ${(blob.size / 1048576).toFixed(1)} MB. The planner stays open.`);
    const save = el("button", { class: "btn primary", type: "button", id: "pl-savepdf" }, appleTouch() ? "Save PDF to Files" : "Save interior PDF");
    save.onclick = () => handOff(blob, name).then((how) => {
      if (how !== "cancelled") api.toast(how === "shared" ? "Choose Save to Files to keep the PDF." : "Interior PDF saved.");
    });
    box.appendChild(note);
    box.appendChild(save);
  }
  function showParts(message) {
    const box = $("#pl-parts");
    if (!box) return;
    box.hidden = false;
    if (message) api.toast(message);
  }

  async function exportInterior(part) {
    const btn = $("#pl-int");
    const note = $("#pl-progress");
    persistPlanner();
    btn.disabled = true; btn.textContent = "Building…";
    if (note) note.textContent = "Starting the planner PDF…";
    try {
      const r = await P.Build.interiorAsync({
        edition: state.edition, year: state.year, weekStart: state.weekStart, themeId: state.themeId, images, plan: pl, part: part || "all",
        onProgress(i, n, txt) { if (note) note.textContent = txt; btn.textContent = "Building " + i + " / " + n; }
      });
      const blob = P.Build.pdfBlob(r.doc);
      r.doc = null;
      const name = fileName(r.pages, r.part);
      showReady(blob, name, r.pages);
      if (!appleTouch()) openBlob(blob, name);
      api.toast(appleTouch() ? "Interior ready. Tap Save PDF to Files." : `Interior ready: ${r.pages} pages`);
      if (note) note.textContent = "";
    } catch (e) {
      showParts("Could not finish the full PDF. Download it in two parts instead.");
      api.toast(e.message || "Could not build the planner PDF.");
      if (note) note.textContent = "";
    }
    btn.disabled = false; btn.textContent = "Download interior PDF";
  }
  function exportCover() {
    persistPlanner();
    const c = P.Build.cover({ edition: state.edition, year: state.year, themeId: state.themeId, pages: pl.pages.length, weeks: pl.weeks.length });
    const blob = P.Build.pdfBlob(c.doc);
    c.doc = null;
    const name = `${state.themeId}-${state.year}-${state.edition}-cover-${pl.pages.length}p.pdf`;
    if (appleTouch()) {
      showReady(blob, name, pl.pages.length);
      api.toast("Cover ready. Tap Save PDF to Files.");
    } else {
      openBlob(blob, name);
      api.toast(`Cover ready: ${c.size.w.toFixed(3)} × ${c.size.h.toFixed(3)} in`);
    }
  }

  async function mount(container, project, a) {
    api = a; state = api.moduleData("planner");
    state.edition = state.edition || "daily"; state.year = state.year || 2027; state.themeId = state.themeId || "cosy-kawaii";
    if (state.weekStart == null) state.weekStart = 1;
    root = el("div", { class: "view planner-view" });
    const themes = P.Themes.list().map(t => `<option value="${t.id}">${t.name} · v${t.version}</option>`).join("");
    root.innerHTML = `
      <div class="panel"><h2>Planner Maker</h2>
        <p class="hint">A dated Day Planner base (year, month and week at a glance, page a day, goals, birthdays, contacts, notes) with a swappable theme pack on top. Swapping the pack only changes decorations — dates and lines never move. 8.5 × 11 in, black &amp; white, no bleed.</p>
        <div class="row pl-controls">
          <label class="field">Edition<select id="pl-ed"><option value="daily">Daily (page a day)</option><option value="weekly">Weekly</option></select></label>
          <label class="field">Theme pack<select id="pl-th">${themes}</select></label>
          <label class="field">Year<input id="pl-yr" type="number" min="2025" max="2035" step="1"></label>
          <label class="field">Week starts<select id="pl-ws"><option value="1">Monday</option><option value="0">Sunday</option></select></label>
        </div>
        <p id="pl-stats" class="mute"></p>
        <div id="pl-live"></div>
        <div class="btn-row"><button id="pl-save" class="btn" type="button">Save</button><button id="pl-int" class="btn primary" type="button">Download interior PDF</button><button id="pl-cov" class="btn" type="button">Download cover PDF</button></div>
        <p id="pl-progress" class="mute" aria-live="polite"></p>
        <div id="pl-ready" hidden></div>
        <div id="pl-parts" hidden>
          <p class="hint">A full daily planner can be too large for iPad Safari in one download. These parts keep the same settings.</p>
          <div class="btn-row"><button id="pl-h1" class="btn" type="button">Download January–June</button><button id="pl-h2" class="btn" type="button">Download July–December</button></div>
        </div>
      </div>
      <div class="pl-main">
        <div class="panel pl-prev">
          <div class="btn-row"><button id="pl-prev" class="btn ghost" type="button">◀</button><span id="pl-page" class="mute"></span><button id="pl-next" class="btn ghost" type="button">▶</button>
            <select id="pl-jump" aria-label="Jump to page"></select></div>
          <canvas id="pl-canvas" width="510" height="660"></canvas>
        </div>
        <div class="panel pl-side"><h3>Monthly colouring pictures</h3>
          <p class="hint">Drop in a PNG (your Midjourney line art) for any month; it replaces the pack's placeholder on that month's colouring page. Pictures are saved in this browser for the selected theme pack only. Christmas pictures suit December or the Christmas pack.</p>
          <div id="pl-pics" class="pl-pics"></div>
        </div>
      </div>`;
    container.innerHTML = ""; container.appendChild(root);
    $("#pl-ed").value = state.edition; $("#pl-th").value = state.themeId; $("#pl-yr").value = state.year; $("#pl-ws").value = String(state.weekStart);
    const save = () => { persistPlanner(); replan(); $("#pl-parts").hidden = state.edition !== "daily"; };
    $("#pl-ed").onchange = e => { state.edition = e.target.value; save(); };
    const saveYear = e => { state.year = Math.max(2025, Math.min(2035, parseInt(e.target.value, 10) || 2027)); save(); };
    $("#pl-yr").onchange = saveYear;
    $("#pl-yr").oninput = saveYear;
    $("#pl-ws").onchange = e => { state.weekStart = parseInt(e.target.value, 10); save(); };
    $("#pl-th").onchange = async e => { state.themeId = e.target.value; persistPlanner(); await loadPictures(); picsGrid(); replan(); };
    $("#pl-prev").onclick = () => { pageIx = Math.max(0, pageIx - 1); draw(); };
    $("#pl-next").onclick = () => { pageIx = Math.min(pl.pages.length - 1, pageIx + 1); draw(); };
    $("#pl-jump").onchange = e => { pageIx = parseInt(e.target.value, 10); draw(); };
    $("#pl-save").onclick = () => { persistPlanner(); if (CBB.Save && CBB.Save.book) CBB.Save.book(); else api.toast("Save is not ready yet."); };
    $("#pl-int").onclick = () => exportInterior("all"); $("#pl-cov").onclick = exportCover;
    $("#pl-h1").onclick = () => exportInterior("h1"); $("#pl-h2").onclick = () => exportInterior("h2");
    $("#pl-parts").hidden = state.edition !== "daily";
    persistPlanner();
    if (P.Preview) live = P.Preview.mount($("#pl-live"));
    replan();
    try { await loadPictures(); } catch (e) { images = []; }
    picsGrid(); draw();
    if (live) live.refresh({ plan: pl, theme: P.Themes.get(state.themeId), images });
  }
  function unmount() { if (live && live.destroy) live.destroy(); live = null; root = null; }
  P.UI = { mount, unmount };
})();
