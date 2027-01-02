/* Colouring Book Maker: UI */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  const ID = "colouring";
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const THUMB_DPI = 90, PREVIEW_DPI = 150;
  let M = null;

  function uid() { return "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  async function getImage(id) {
    if (M.imgs.has(id)) return M.imgs.get(id);
    const blob = await CBB.ColouringStore.get(id);
    if (!blob) throw new Error("Original image missing");
    const url = URL.createObjectURL(blob), img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error("Could not read image")); img.src = url; });
    const r = { img, w: img.naturalWidth, h: img.naturalHeight, url };
    M.imgs.set(id, r); return r;
  }
  const niceName = (n) => n.replace(/\.[a-z0-9]+$/i, "").replace(/[_\-]+/g, " ").replace(/\s+/g, " ").trim();

  /* ---------- adding images ---------- */
  async function addFiles(files) {
    const list = Array.from(files).filter(f => /^image\/(png|jpe?g|webp|gif|bmp)$/i.test(f.type) || /\.(png|jpe?g|webp|gif|bmp)$/i.test(f.name));
    if (!list.length) { M.api.toast("No images found. PNG and JPG work best."); return; }
    list.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    let added = 0, bad = 0;
    for (const f of list) {
      try {
        const id = uid(); await CBB.ColouringStore.put(id, f);
        const r = await getImage(id);
        M.st.images.push({ id, name: f.name, w: r.w, h: r.h, rot: 0, caption: "", custom: false, cu: {} });
        added++;
        if (added % 4 === 0) { M.status("Adding pictures… " + added + " of " + list.length); }
      } catch (e) { bad++; }
    }
    M.status("");
    if (!M.sel && M.st.images.length) M.sel = M.st.images[0].id;
    M.api.toast("Added " + added + " picture" + (added === 1 ? "" : "s") + (bad ? " (" + bad + " could not be read)" : "") + ".");
    changed(true);
  }
  async function walkEntry(entry, out) {
    if (entry.isFile) await new Promise(r => entry.file(f => { out.push(f); r(); }, r));
    else if (entry.isDirectory) {
      const rd = entry.createReader();
      for (;;) { const batch = await new Promise(r => rd.readEntries(r, () => r([]))); if (!batch.length) break; for (const e of batch) await walkEntry(e, out); }
    }
  }

  function changed(full) { M.api.changed(); if (full) { renderGrid(); renderSummary(); } schedule(); renderSummary(); }

  /* ---------- settings controls ---------- */
  function target() { const a = M.st.images.find(i => i.id === M.sel); return a && a.custom ? a.cu : M.st.s.cleanup; }
  function curImg() { return M.st.images.find(i => i.id === M.sel) || null; }
  function eff() { const a = curImg(); return CBB.ColouringBuild.cleanupFor(M.st, a); }

  function ctl(label, key, min, max, step, fmt, hint) {
    return `<label class="cbc-row"><span class="cbc-lbl">${label}</span><input type="range" data-k="${key}" min="${min}" max="${max}" step="${step}"><output data-o="${key}"></output></label>${hint ? `<p class="cbc-hint">${hint}</p>` : ""}`;
  }
  function syncControls() {
    const e = eff(), root = M.root;
    root.querySelectorAll("[data-k]").forEach(el => {
      const k = el.dataset.k;
      if (el.type === "checkbox") el.checked = !!e[k];
      else if (el.tagName === "SELECT") el.value = String(e[k]);
      else el.value = e[k] === 0 && k === "T" ? 130 : e[k];
      const o = root.querySelector(`[data-o="${k}"]`);
      if (o) o.textContent = fmtVal(k, e);
      if (k === "T") el.disabled = !e.T;
    });
    const auto = root.querySelector("#cbcAuto"); if (auto) auto.checked = !e.T;
    root.querySelectorAll("[data-mode]").forEach(b => b.classList.toggle("on", b.dataset.mode === e.mode));
    root.querySelector("#cbcCrispOnly").style.display = e.mode === "crisp" ? "" : "none";
    root.querySelector("#cbcGreysOnly").style.display = e.mode === "greys" ? "" : "none";
    const a = curImg(), cb = root.querySelector("#cbcCustom"); cb.checked = !!(a && a.custom); cb.disabled = !a;
    root.querySelector("#cbcTarget").textContent = a && a.custom ? "Editing just “" + (a.caption || niceName(a.name)) + "”" : "Editing the settings for all pictures";
  }
  function fmtVal(k, e) {
    const v = e[k];
    if (k === "T") return e.T ? String(e.T) : "auto";
    if (k === "thick") return v === 0 ? "as drawn" : v > 0 ? "+" + v + " bolder" : v + " finer";
    if (k === "despeckle") return v ? "specks up to " + v + " px" : "off";
    if (k === "clear") return v ? "above " + v : "off";
    return String(v);
  }
  function onControl(el) {
    const k = el.dataset.k, t = target();
    let v = el.type === "checkbox" ? el.checked : el.tagName === "SELECT" ? el.value : Number(el.value);
    if (k === "invert") v = String(v);
    t[k] = v; syncControls(); M.api.changed(); schedule(true);
  }

  /* ---------- rendering ---------- */
  let timer = 0;
  function schedule(onlySel) { clearTimeout(timer); timer = setTimeout(() => refresh(onlySel), 180); }
  const keyOf = (spec, st, dpi) => JSON.stringify([spec.type, spec.art && CBB.ColouringBuild.cleanupFor(st, spec.art), spec.placement && [spec.placement.rot, spec.placement.scale, spec.placement.x, spec.placement.y], spec.imgBox, spec.box, spec.art && spec.art.caption, st.s.caption, spec.art && spec.art.id, dpi]);

  async function refresh(onlySel) {
    const token = ++M.token, st = M.st, B = CBB.ColouringBuild;
    if (!M.root || !M.root.isConnected) return;
    const sp = B.specs(M.project, st); M.sp = sp;
    renderSummary();
    const bySpec = new Map(); sp.specs.forEach(s => { if (s.type === "art") bySpec.set(s.art.id, s); });
    const env = B.makeEnv(st, getImage, THUMB_DPI);
    await CBB.ColouringRender.ensureFonts();
    // selected preview first
    const selSpec = bySpec.get(M.sel);
    if (selSpec) await paintPreview(selSpec, token);
    for (const art of st.images) {
      if (token !== M.token) return;
      if (onlySel && art.id !== M.sel) continue;
      const spec = bySpec.get(art.id), tile = M.root.querySelector(`.cbc-tile[data-id="${art.id}"]`);
      if (!spec || !tile) continue;
      const key = keyOf(spec, st, THUMB_DPI);
      updateBadges(tile, spec);
      if (tile._key === key) continue;
      try {
        const r = await CBB.ColouringRender.renderPage(spec, env);
        if (token !== M.token) return;
        const holder = tile.querySelector(".cbc-th"), c = document.createElement("canvas");
        const w = 280, h = Math.round(w * r.canvas.height / r.canvas.width); c.width = w; c.height = h;
        const x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(r.canvas, 0, 0, w, h);
        holder.innerHTML = ""; holder.appendChild(c); tile._key = key; tile._info = r.info; updateBadges(tile, spec);
      } catch (e) { tile.querySelector(".cbc-th").textContent = "⚠ " + e.message; }
      await new Promise(r => setTimeout(r, 0));
    }
  }
  function updateBadges(tile, spec) {
    const b = tile.querySelector(".cbc-badges"), dpi = Math.round(spec.dpi), info = tile._info || {}, art = spec.art, out = [];
    if (dpi < 300) out.push(`<span class="cbc-b ${dpi < 200 ? "bad" : "warn"}" title="This picture prints at ${dpi} DPI at this size. KDP likes 300.">⚠ ${dpi} dpi</span>`); else out.push(`<span class="cbc-b ok">${dpi} dpi</span>`);
    if (info.inverted) out.push('<span class="cbc-b" title="Looked like white-on-black art, so it was flipped">⇄ inverted</span>');
    if (art.custom) out.push('<span class="cbc-b" title="This picture has its own clean-up settings">✎ custom</span>');
    if (info.ink > 0.4) out.push('<span class="cbc-b warn" title="More than 40% of this page is black. It may print heavy; try raising the threshold.">heavy ink</span>');
    b.innerHTML = out.join("");
  }
  async function paintPreview(spec, token) {
    const pane = M.root.querySelector("#cbcAfter"), before = M.root.querySelector("#cbcBefore");
    const art = spec.art, im = await getImage(art.id);
    before.innerHTML = `<img alt="" src="${im.url}" style="transform:rotate(${spec.placement.rot}deg)"><small>${im.w} × ${im.h} px</small>`;
    const env = CBB.ColouringBuild.makeEnv(M.st, getImage, PREVIEW_DPI);
    const r = await CBB.ColouringRender.renderPage(spec, env);
    if (token !== M.token) return;
    pane.innerHTML = ""; r.canvas.className = "cbc-prevc"; pane.appendChild(r.canvas);
    const i = r.info; if (i.threshold) M.lastT = i.threshold; const small = document.createElement("small");
    small.textContent = `${Math.round(spec.dpi)} dpi at print size · threshold ${i.threshold != null ? Math.round(i.threshold) : "—"} · ${i.removed || 0} specks removed · ${(i.ink * 100).toFixed(1)}% ink${i.inverted ? " · inverted" : ""}`;
    pane.appendChild(small);
  }

  /* ---------- grid ---------- */
  function renderGrid() {
    const g = M.root.querySelector("#cbcGrid"), st = M.st;
    if (!st.images.length) { g.innerHTML = `<div class="cbc-empty">Drop your Midjourney pictures here, or press “Add pictures”.<br><small>PNG or JPG, as many as you like.</small></div>`; return; }
    g.innerHTML = st.images.map((a, i) => `<div class="cbc-tile${a.id === M.sel ? " sel" : ""}" draggable="true" data-id="${a.id}">
      <div class="cbc-no">${i + 1}</div>
      <div class="cbc-th"><span class="cbc-wait">…</span></div>
      <div class="cbc-badges"></div>
      <input class="cbc-cap" type="text" placeholder="Page title (optional)" value="${esc(a.caption)}" maxlength="60">
      <div class="cbc-acts"><button class="cbc-mini" data-act="rot" title="Turn 90°">↻</button><button class="cbc-mini" data-act="left" title="Move earlier">←</button><button class="cbc-mini" data-act="right" title="Move later">→</button><button class="cbc-mini" data-act="del" title="Remove">✕</button></div>
      <div class="cbc-fn" title="${esc(a.name)}">${esc(a.name)}</div></div>`).join("");
    syncControls();
  }
  function move(id, to) {
    const arr = M.st.images, from = arr.findIndex(a => a.id === id); if (from < 0) return;
    const [x] = arr.splice(from, 1); arr.splice(Math.max(0, Math.min(arr.length, to)), 0, x);
    M.root.querySelectorAll(".cbc-tile").forEach(t => { delete t._key; });
    changed(true);
  }
  async function removeImage(id) {
    const i = M.st.images.findIndex(a => a.id === id); if (i < 0) return;
    M.st.images.splice(i, 1); CBB.ColouringStore.del(id); const r = M.imgs.get(id); if (r) { URL.revokeObjectURL(r.url); M.imgs.delete(id); }
    if (M.sel === id) M.sel = M.st.images.length ? M.st.images[Math.min(i, M.st.images.length - 1)].id : null;
    changed(true);
  }

  /* ---------- summary ---------- */
  function renderSummary() {
    if (!M || !M.root) return;
    const st = M.st, B = CBB.ColouringBuild, sp = B.specs(M.project, st), K = CBB.KDP;
    M.sp = sp; const root = M.root;
    const arts = sp.specs.filter(s => s.type === "art"), low = arts.filter(s => s.dpi < 300);
    const n = sp.specs.length, trim = sp.trim;
    const lines = [];
    lines.push(`<b>${n} pages</b> · ${trim.label} · sheet ${sp.sheet.w} × ${sp.sheet.h} in${M.project.bleed ? " (with bleed)" : ""}`);
    lines.push(`${st.images.length} picture${st.images.length === 1 ? "" : "s"}${st.s.sided === "single" && st.images.length ? " → each gets a back page, so " + st.images.length + " pictures = " + st.images.length * 2 + " pages" : ""}`);
    sp.notes.forEach(t => lines.push("ℹ " + t));
    if (n > K.MAX_PAGES) lines.push(`<span class="bad">⚠ KDP allows at most ${K.MAX_PAGES} pages.</span>`);
    if (low.length) lines.push(`<span class="${low.some(s => s.dpi < 200) ? "bad" : "warn"}">⚠ ${low.length} picture${low.length > 1 ? "s" : ""} under 300 DPI at this size (lowest ${Math.round(Math.min(...low.map(s => s.dpi)))} dpi). They may look soft in print. Try “Bleed/fill” off, a smaller trim, or higher-res art.</span>`);
    if (M.project.bleed === false && st.s.place === "bleed") lines.push('<span class="warn">Full-bleed is on but the book has no bleed: pictures will just fill the trim page.</span>');
    root.querySelector("#cbcSummary").innerHTML = lines.map(l => `<div>${l}</div>`).join("");
    root.querySelector("#cbcBuildBtns").querySelectorAll("button").forEach(b => { if (b.dataset.needs !== "none") b.disabled = !st.images.length || n > K.MAX_PAGES; });
    const dl = root.querySelector("#cbcDpiList");
    dl.innerHTML = low.length ? low.slice(0, 20).map(s => `<li><button class="cbc-link" data-pick="${s.art.id}">${esc(s.art.caption || niceName(s.art.name))}</button> ${Math.round(s.dpi)} dpi (${s.art.w}×${s.art.h}px)</li>`).join("") : "";
  }

  /* ---------- build actions ---------- */
  async function doExport() {
    const btn = M.root.querySelector("#cbcPdf"); btn.disabled = true;
    try {
      const r = await CBB.ColouringBuild.exportPdf(M.project, M.st, getImage, (i, n) => M.status(`Making the PDF… page ${i} of ${n}`));
      M.api.download(r.blob, (M.project.name || "colouring-book").replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-") + "-colouring-interior.pdf");
      M.status(`PDF ready: ${r.pages} pages, ${r.sheet.w} × ${r.sheet.h} in.`);
    } catch (e) { M.status("Could not make the PDF: " + e.message, true); }
    btn.disabled = false; renderSummary();
  }
  async function doAdd(mode) {
    try {
      const had = M.project.sections.some(s => s.opts && s.opts.src === "colouring");
      const r = await CBB.ColouringBuild.addToInterior(M.project, M.st, getImage, mode, (i, n) => M.status(`Adding pages… ${i} of ${n}`));
      M.api.changed();
      const pc = CBB.Builder.pageCount(M.project.sections);
      M.status(`Added ${r.pages} pages to the Interior (${r.sections} section${r.sections > 1 ? "s" : ""}). The book now has ${pc} pages.`);
      M.api.toast("Added to Interior. Book is now " + pc + " pages.");
      M.root.querySelector("#cbcAfterAdd").hidden = false; M.root.querySelector("#cbcAfterAddTxt").textContent = `Your Interior now has ${pc} pages. The Cover Designer and Cover Calculator will use this page count.`;
    } catch (e) { M.status("Could not add: " + e.message, true); }
  }

  /* ---------- mount ---------- */
  function mount(container, project, api) {
    const B = CBB.ColouringBuild, S = CBB.ColouringStore;
    CBB.ColouringRender.loadFonts();
    const st = api.moduleData(ID); B.mergeSettings(st);
    M = { root: container, project, api, st, imgs: new Map(), sel: (st.images[0] || {}).id || null, token: 0, sp: null, status: () => {} };
    const K = CBB.KDP;
    container.innerHTML = `<div class="view cbc">
      <div class="cbc-hero"><h3>🖍️ Colouring Book Maker</h3><p>Drop in your Midjourney pictures, tidy them into crisp black-and-white line art, and send them to your Interior or a print-ready PDF.</p></div>
      <div class="cbc-split">
        <div class="cbc-left">
          <details class="cbc-card" open><summary>1 · Book size</summary>
            <label class="cbc-row"><span class="cbc-lbl">Trim size</span><select id="cbcTrim">${K.TRIMS.map(t => `<option value="${t.id}">${t.label}</option>`).join("")}</select></label>
            <label class="cbc-row"><span class="cbc-lbl">Bleed</span><span><input type="checkbox" id="cbcBleed"> add 0.125 in bleed</span></label>
            <p class="cbc-hint">Colouring books usually use 8.5 × 11 in. These match the Interior tab.</p></details>
          <details class="cbc-card" open><summary>2 · Clean up the line art</summary>
            <p class="cbc-target" id="cbcTarget"></p>
            <div class="cbc-seg"><button data-mode="crisp">Crisp black &amp; white</button><button data-mode="greys">Keep soft greys</button></div>
            <div id="cbcCrispOnly">
              <label class="cbc-row"><span class="cbc-lbl">Threshold</span><span class="cbc-grow"><label class="cbc-chk"><input type="checkbox" id="cbcAuto"> auto</label><input type="range" data-k="T" min="70" max="215" step="1"><output data-o="T"></output></span></label>
              <p class="cbc-hint">Higher = more grey turns black. Lower = only the darkest lines stay.</p>
              ${ctl("Edge softness", "soft", 0, 60, 1, null, "Low = hard pixel edges, high = smoother lines.")}
            </div>
            <div id="cbcGreysOnly">
              ${ctl("Black point", "black", 0, 120, 1)}${ctl("White point", "white", 130, 255, 1)}${ctl("Contrast curve", "gamma", 0.4, 2.5, 0.05)}
            </div>
            <label class="cbc-row"><span class="cbc-lbl">Clear paper grey</span><span><input type="checkbox" data-k="flatten"> flatten uneven background</span></label>
            ${ctl("Whiten light areas", "clear", 0, 255, 1, null, "Anything lighter than this becomes pure white. 0 = off.")}
            ${ctl("Remove specks", "despeckle", 0, 30, 1, null, "Deletes tiny dots and dust. Lines are never touched.")}
            ${ctl("Line weight", "thick", -3, 5, 1, null, "Make thin Midjourney lines bolder for markers, or finer for pencils.")}
            <label class="cbc-row"><span class="cbc-lbl">White-on-black?</span><select data-k="invert"><option value="auto">Auto-detect</option><option value="off">Never flip</option><option value="on">Always flip</option></select></label>
            <label class="cbc-row"><span class="cbc-lbl">Just this picture</span><span><input type="checkbox" id="cbcCustom"> use its own settings</span></label>
            <div class="cbc-btns"><button class="btn ghost" id="cbcApplyAll">Use these for every picture</button><button class="btn ghost" id="cbcReset">Reset to defaults</button></div>
          </details>
          <details class="cbc-card" open><summary>3 · Page layout</summary>
            <label class="cbc-row"><span class="cbc-lbl">Picture size</span><select id="cbcPlace"><option value="fit">Fit inside the margins</option><option value="fill">Fill the margin area (crops)</option><option value="bleed">Full page / bleed (crops)</option></select></label>
            <label class="cbc-row"><span class="cbc-lbl">Extra margin</span><span class="cbc-grow"><input type="range" id="cbcExtra" min="0" max="1" step="0.05"><output id="cbcExtraO"></output></span></label>
            <label class="cbc-row"><span class="cbc-lbl">Turn to fit</span><span><input type="checkbox" id="cbcRotate"> rotate wide pictures</span></label>
            <label class="cbc-row"><span class="cbc-lbl">Printing</span><select id="cbcSided"><option value="single">Single-sided (blank back page)</option><option value="double">Double-sided (pictures back to back)</option></select></label>
            <label class="cbc-row" id="cbcBackRow"><span class="cbc-lbl">Back of each page</span><select id="cbcBack"><option value="blank">Blank</option><option value="test">Colour test strip</option><option value="text">A little message</option></select></label>
            <label class="cbc-row" id="cbcBackTextRow"><span class="cbc-lbl">Message</span><input type="text" id="cbcBackText" maxlength="80"></label>
            <p class="cbc-hint" id="cbcSidedHint"></p>
            <label class="cbc-row"><span class="cbc-lbl">Page titles</span><select id="cbcCapPos"><option value="none">None</option><option value="bottom">Below the picture</option><option value="top">Above the picture</option></select></label>
            <label class="cbc-row"><span class="cbc-lbl">Title style</span><span class="cbc-grow"><select id="cbcCapFont"><option value="fredoka">Rounded</option><option value="hand">Handwritten</option></select><input type="number" id="cbcCapSize" min="10" max="48" style="width:62px"> pt</span></label>
            <div class="cbc-btns"><button class="btn ghost" id="cbcCapsFromNames">Fill titles from file names</button><button class="btn ghost" id="cbcCapsClear">Clear titles</button></div>
            <label class="cbc-row"><span class="cbc-lbl">24-page minimum</span><span><input type="checkbox" id="cbcPad"> add blank pages if short</span></label>
          </details>
          <details class="cbc-card"><summary>4 · Front pages</summary>
            <label class="cbc-row"><span class="cbc-lbl">Title page</span><span><input type="checkbox" id="cbcFTitle"> include</span></label>
            <label class="cbc-row"><span class="cbc-lbl">Book title</span><input type="text" id="cbcTitleText" maxlength="70"></label>
            <label class="cbc-row"><span class="cbc-lbl">Subtitle</span><input type="text" id="cbcSub" maxlength="80"></label>
            <label class="cbc-row"><span class="cbc-lbl">Author</span><input type="text" id="cbcAuthor" maxlength="60"></label>
            <label class="cbc-row"><span class="cbc-lbl">Belongs-to page</span><span><input type="checkbox" id="cbcFBel"> include</span></label>
            <label class="cbc-row"><span class="cbc-lbl">Wording</span><input type="text" id="cbcBelText" maxlength="60"></label>
            <label class="cbc-row"><span class="cbc-lbl">Colour test page</span><span><input type="checkbox" id="cbcFTest"> include</span></label>
          </details>
        </div>
        <div class="cbc-main">
          <div class="cbc-card cbc-tools">
            <input type="file" id="cbcFiles" accept="image/*" multiple hidden><input type="file" id="cbcFolder" webkitdirectory multiple hidden>
            <button class="btn primary" id="cbcAdd">＋ Add pictures</button><button class="btn ghost" id="cbcAddFolder">📁 Add a folder</button>
            <button class="btn ghost" id="cbcClear">Remove all</button><span class="cbc-grow"></span><span class="cbc-status" id="cbcStatus"></span>
          </div>
          <div class="cbc-card" id="cbcPrev"><h4>Before and after <small id="cbcPrevName"></small></h4>
            <div class="cbc-ba"><div><span class="cbc-cap2">Original</span><div id="cbcBefore" class="cbc-pane"><span class="cbc-mute">Pick a picture below</span></div></div><div><span class="cbc-cap2">Print page</span><div id="cbcAfter" class="cbc-pane"></div></div></div></div>
          <div class="cbc-card"><h4>Your pictures <small>drag to reorder · click one to tweak it</small></h4><div id="cbcGrid" class="cbc-grid"></div></div>
          <div class="cbc-card cbc-sum"><h4>Your book</h4><div id="cbcSummary"></div><ul id="cbcDpiList" class="cbc-dpi"></ul>
            <div class="cbc-btns" id="cbcBuildBtns"><button class="btn" id="cbcSave" type="button">Save</button><button class="btn primary cbc-go" id="cbcAddBook">Add to my Interior</button><button class="btn" id="cbcPdf">Download interior PDF</button></div>
            <p class="cbc-hint">“Add to my Interior” replaces earlier colouring pages from this tool and keeps any other pages. The PDF is separate and made at 300 DPI at the exact KDP page size.</p>
            <div class="cbc-after" id="cbcAfterAdd" hidden><span id="cbcAfterAddTxt"></span> <button class="btn ghost" id="cbcGoInterior">See the Interior</button> <button class="btn ghost" id="cbcGoCover">Design the cover →</button></div>
            <div class="cbc-status" id="cbcStatus2"></div></div>
        </div></div></div>`;
    const $ = (s) => container.querySelector(s), s = st.s;
    M.status = (t, bad) => { const el = $("#cbcStatus2"), e2 = $("#cbcStatus"); if (el) { el.textContent = t; el.classList.toggle("bad", !!bad); } if (e2) e2.textContent = t && t.length < 60 ? t : ""; };
    // book size
    $("#cbcTrim").value = project.trimId; $("#cbcBleed").checked = !!project.bleed;
    $("#cbcTrim").onchange = (e) => { project.trimId = e.target.value; changed(true); M.root.querySelectorAll(".cbc-tile").forEach(t => delete t._key); };
    $("#cbcBleed").onchange = (e) => { project.bleed = e.target.checked; changed(true); M.root.querySelectorAll(".cbc-tile").forEach(t => delete t._key); };
    // clean-up
    container.querySelector(".cbc").addEventListener("input", (e) => { if (e.target.dataset && e.target.dataset.k && e.target.id !== "cbcAuto") onControl(e.target); });
    container.querySelector(".cbc").addEventListener("change", (e) => { if (e.target.dataset && e.target.dataset.k && e.target.tagName === "SELECT") onControl(e.target); });
    $("#cbcAuto").onchange = (e) => { const t = target(); t.T = e.target.checked ? 0 : (Math.round(M.lastT || 130)); syncControls(); M.api.changed(); schedule(true); };
    container.querySelectorAll("[data-mode]").forEach(b => b.onclick = () => { target().mode = b.dataset.mode; syncControls(); M.api.changed(); schedule(true); });
    $("#cbcCustom").onchange = (e) => { const a = curImg(); if (!a) return; a.custom = e.target.checked; if (a.custom) a.cu = JSON.parse(JSON.stringify(st.s.cleanup)); syncControls(); changed(false); M.root.querySelectorAll(".cbc-tile").forEach(t => { if (t.dataset.id === a.id) delete t._key; }); };
    $("#cbcApplyAll").onclick = () => { st.images.forEach(a => { a.custom = false; a.cu = {}; }); M.root.querySelectorAll(".cbc-tile").forEach(t => delete t._key); syncControls(); changed(true); };
    $("#cbcReset").onclick = () => { const t = target(); Object.keys(t).forEach(k => delete t[k]); Object.assign(t, JSON.parse(JSON.stringify(CBB.Cleanup.DEFAULTS))); syncControls(); changed(false); };
    // layout
    $("#cbcPlace").value = s.place; $("#cbcExtra").value = s.extra; $("#cbcRotate").checked = !!s.autoRotate; $("#cbcSided").value = s.sided; $("#cbcBack").value = s.back; $("#cbcBackText").value = s.backText;
    $("#cbcCapPos").value = s.caption.pos; $("#cbcCapFont").value = s.caption.font; $("#cbcCapSize").value = s.caption.size; $("#cbcPad").checked = s.pad !== false;
    const lay = () => {
      $("#cbcExtraO").textContent = (+s.extra).toFixed(2) + " in"; $("#cbcExtra").disabled = s.place === "bleed";
      $("#cbcBackRow").style.display = s.sided === "single" ? "" : "none"; $("#cbcBackTextRow").style.display = s.sided === "single" && s.back === "text" ? "" : "none";
      $("#cbcSidedHint").textContent = s.sided === "single" ? "Every picture sits on a right-hand page with a back page behind it, so marker ink can’t bleed onto the next picture. It doubles your page count." : "Pictures are printed on both sides of the paper. Markers may bleed through, so this suits crayons and pencils.";
    };
    const bind = (sel, fn, ev) => $(sel).addEventListener(ev || "change", (e) => { fn(e.target); lay(); M.root.querySelectorAll(".cbc-tile").forEach(t => delete t._key); changed(true); });
    bind("#cbcPlace", el => s.place = el.value); bind("#cbcExtra", el => s.extra = Number(el.value), "input"); bind("#cbcRotate", el => s.autoRotate = el.checked);
    bind("#cbcSided", el => s.sided = el.value); bind("#cbcBack", el => s.back = el.value); bind("#cbcBackText", el => s.backText = el.value, "input");
    bind("#cbcCapPos", el => s.caption.pos = el.value); bind("#cbcCapFont", el => s.caption.font = el.value); bind("#cbcCapSize", el => s.caption.size = Math.max(8, Math.min(60, Number(el.value) || 20)), "input");
    bind("#cbcPad", el => s.pad = el.checked);
    $("#cbcCapsFromNames").onclick = () => { st.images.forEach(a => { a.caption = niceName(a.name).replace(/\b\w/g, c => c.toUpperCase()); }); if (s.caption.pos === "none") { s.caption.pos = "bottom"; $("#cbcCapPos").value = "bottom"; } renderGrid(); changed(true); };
    $("#cbcCapsClear").onclick = () => { st.images.forEach(a => a.caption = ""); renderGrid(); changed(true); };
    // front
    const f = s.front; $("#cbcFTitle").checked = f.title; $("#cbcFBel").checked = f.belongs; $("#cbcFTest").checked = f.test; $("#cbcTitleText").value = f.titleText; $("#cbcSub").value = f.subtitle; $("#cbcAuthor").value = f.author; $("#cbcBelText").value = f.belongsText;
    bind("#cbcFTitle", el => f.title = el.checked); bind("#cbcFBel", el => f.belongs = el.checked); bind("#cbcFTest", el => f.test = el.checked);
    bind("#cbcTitleText", el => f.titleText = el.value, "input"); bind("#cbcSub", el => f.subtitle = el.value, "input"); bind("#cbcAuthor", el => f.author = el.value, "input"); bind("#cbcBelText", el => f.belongsText = el.value, "input");
    lay();
    // files
    $("#cbcAdd").onclick = () => $("#cbcFiles").click(); $("#cbcAddFolder").onclick = () => $("#cbcFolder").click();
    $("#cbcFiles").onchange = (e) => { addFiles(e.target.files); e.target.value = ""; }; $("#cbcFolder").onchange = (e) => { addFiles(e.target.files); e.target.value = ""; };
    $("#cbcClear").onclick = () => { if (!st.images.length || !confirm("Remove all " + st.images.length + " pictures from this tool? (Pages already added to the Interior stay.)")) return; st.images.slice().forEach(a => { S.del(a.id); }); st.images.length = 0; M.sel = null; M.imgs.clear(); $("#cbcBefore").innerHTML = ""; $("#cbcAfter").innerHTML = ""; changed(true); };
    // drag and drop (files in, tiles reorder)
    const main = $(".cbc-main");
    ["dragenter", "dragover"].forEach(ev => main.addEventListener(ev, (e) => { if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes("Files")) { e.preventDefault(); main.classList.add("drop"); } }));
    main.addEventListener("dragleave", (e) => { if (!main.contains(e.relatedTarget)) main.classList.remove("drop"); });
    main.addEventListener("drop", async (e) => {
      if (!(e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length)) return;
      e.preventDefault(); main.classList.remove("drop");
      const items = e.dataTransfer.items ? Array.from(e.dataTransfer.items).map(i => i.webkitGetAsEntry && i.webkitGetAsEntry()).filter(Boolean) : [];
      if (items.length && items.some(i => i.isDirectory)) { const out = []; for (const en of items) await walkEntry(en, out); addFiles(out); } else addFiles(e.dataTransfer.files);
    });
    const grid = $("#cbcGrid"); let dragId = null;
    grid.addEventListener("dragstart", (e) => { const t = e.target.closest(".cbc-tile"); if (!t) return; dragId = t.dataset.id; e.dataTransfer.effectAllowed = "move"; try { e.dataTransfer.setData("text/plain", dragId); } catch (x) { /* */ } t.classList.add("drag"); });
    grid.addEventListener("dragend", () => { dragId = null; grid.querySelectorAll(".drag,.over").forEach(t => t.classList.remove("drag", "over")); });
    grid.addEventListener("dragover", (e) => { if (!dragId) return; e.preventDefault(); const t = e.target.closest(".cbc-tile"); grid.querySelectorAll(".over").forEach(x => x.classList.remove("over")); if (t) t.classList.add("over"); });
    grid.addEventListener("drop", (e) => { if (!dragId) return; e.preventDefault(); const t = e.target.closest(".cbc-tile"); if (t && t.dataset.id !== dragId) { move(dragId, st.images.findIndex(a => a.id === t.dataset.id)); } dragId = null; });
    grid.addEventListener("click", (e) => {
      const t = e.target.closest(".cbc-tile"); if (!t) return; const id = t.dataset.id, act = e.target.dataset.act, i = st.images.findIndex(a => a.id === id);
      if (act === "del") return removeImage(id);
      if (act === "left") return move(id, i - 1); if (act === "right") return move(id, i + 1);
      if (act === "rot") { st.images[i].rot = ((st.images[i].rot || 0) + 90) % 360; delete t._key; changed(false); return refresh(); }
      if (e.target.tagName === "INPUT") return;
      M.sel = id; grid.querySelectorAll(".sel").forEach(x => x.classList.remove("sel")); t.classList.add("sel"); syncControls(); $("#cbcPrevName").textContent = "· " + (st.images[i].caption || niceName(st.images[i].name)); schedule(true);
    });
    grid.addEventListener("input", (e) => { if (!e.target.classList.contains("cbc-cap")) return; const t = e.target.closest(".cbc-tile"), a = st.images.find(x => x.id === t.dataset.id); a.caption = e.target.value; delete t._key; M.api.changed(); schedule(); });
    $("#cbcDpiList").addEventListener("click", (e) => { const id = e.target.dataset.pick; if (!id) return; M.sel = id; renderGrid(); schedule(true); });
    $("#cbcSave").onclick = () => { M.api.changed(); if (CBB.Save && CBB.Save.book) CBB.Save.book(); else M.api.toast("Save is not ready yet."); };
    $("#cbcPdf").onclick = doExport; $("#cbcAddBook").onclick = () => { const has = project.sections.some(x => x.opts && x.opts.src === "colouring"); if (!has && project.sections.length && !confirm("Your Interior already has pages. Add the colouring pages after them? (Cancel to stop.)")) return; doAdd(has ? "replace" : "end"); };
    $("#cbcGoInterior").onclick = () => api.navigate("interior"); $("#cbcGoCover").onclick = () => (CBB.openCoverDesigner ? CBB.openCoverDesigner(project, api) : api.navigate("cover-designer"));
    renderGrid(); renderSummary(); refresh();
    if (M.sel) { const a = curImg(); if (a) $("#cbcPrevName").textContent = "· " + (a.caption || niceName(a.name)); }
    window.__cbcDebug = () => M;
  }
  function unmount() { if (M) { M.token++; M.imgs.forEach(r => URL.revokeObjectURL(r.url)); } M = null; }
  CBB.ColouringUI = { mount, unmount, ID };
})();
