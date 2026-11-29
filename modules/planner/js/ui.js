/* Planner Maker screen: pick edition + theme pack, drop in monthly colouring PNGs, preview, download PDFs. */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  const P = (CBB.Planner = CBB.Planner || {});
  const DB = "cbb-planner", STORE = "colouring";
  let root = null, state = null, api = null, pl = null, images = [], pageIx = 0;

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
      inp.onchange = async () => { const f = inp.files[0]; if (!f) return; const d = await shrink(f); if (!d) return api.toast("Could not read that image"); await putPic(`${state.themeId}:${m}`, d); await loadPictures(); picsGrid(); jumpTo(m); };
      cell.appendChild(inp);
      if (has && has.own) { const b = el("button", { class: "btn ghost", type: "button" }, "Clear"); b.onclick = async () => { await delPic(`${state.themeId}:${m}`); await loadPictures(); picsGrid(); draw(); }; cell.appendChild(b); }
      g.appendChild(cell);
    }
  }
  function jumpTo(m) { const i = pl.pages.findIndex(p => p.type === "colouring" && p.month === m); if (i >= 0) { pageIx = i; draw(); } }

  async function exportInterior() {
    const btn = $("#pl-int"); btn.disabled = true; btn.textContent = "Building…";
    await new Promise(r => setTimeout(r, 30));
    try {
      const r = P.Build.interior({ edition: state.edition, year: state.year, weekStart: state.weekStart, themeId: state.themeId, images });
      api.download(r.doc.output("blob"), `${state.themeId}-${state.year}-${state.edition}-interior-${r.pages}p.pdf`);
      api.toast(`Interior ready: ${r.pages} pages`);
    } catch (e) { api.toast(e.message); }
    btn.disabled = false; btn.textContent = "Download interior PDF";
  }
  function exportCover() {
    const c = P.Build.cover({ edition: state.edition, year: state.year, themeId: state.themeId, pages: pl.pages.length, weeks: pl.weeks.length });
    api.download(c.doc.output("blob"), `${state.themeId}-${state.year}-${state.edition}-cover-${pl.pages.length}p.pdf`);
    api.toast(`Cover ready: ${c.size.w.toFixed(3)} × ${c.size.h.toFixed(3)} in`);
  }

  async function mount(container, project, a) {
    api = a; state = api.moduleData();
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
        <div class="btn-row"><button id="pl-int" class="btn primary" type="button">Download interior PDF</button><button id="pl-cov" class="btn" type="button">Download cover PDF</button></div>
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
    const save = () => { api.changed(); replan(); };
    $("#pl-ed").onchange = e => { state.edition = e.target.value; save(); };
    $("#pl-yr").onchange = e => { state.year = Math.max(2025, Math.min(2035, parseInt(e.target.value, 10) || 2027)); save(); };
    $("#pl-ws").onchange = e => { state.weekStart = parseInt(e.target.value, 10); save(); };
    $("#pl-th").onchange = async e => { state.themeId = e.target.value; api.changed(); await loadPictures(); picsGrid(); replan(); };
    $("#pl-prev").onclick = () => { pageIx = Math.max(0, pageIx - 1); draw(); };
    $("#pl-next").onclick = () => { pageIx = Math.min(pl.pages.length - 1, pageIx + 1); draw(); };
    $("#pl-jump").onchange = e => { pageIx = parseInt(e.target.value, 10); draw(); };
    $("#pl-int").onclick = exportInterior; $("#pl-cov").onclick = exportCover;
    replan();
    try { await loadPictures(); } catch (e) { images = []; }
    picsGrid(); draw();
  }
  function unmount() { root = null; }
  P.UI = { mount, unmount };
})();
