/* Artboards (SVG book): page panel, stage, inspector. Scoped to .sp */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  const C = CBB.SvgPagesCore, X = () => CBB.SvgPagesExport, K = () => CBB.KDP;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const uid = () => "a" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const niceName = (n) => String(n || "").replace(/\.[a-z0-9]+$/i, "").replace(/[_\-]+/g, " ").replace(/\s+/g, " ").trim();
  let M = null;

  /* ---------- project data ---------- */
  function ensure(project) {
    if (!project.data) project.data = {};
    const d = project.data.svgpages = project.data.svgpages || {};
    if (!Array.isArray(d.pages)) d.pages = [];
    d.book = Object.assign({ frontTitle: true, frontCopy: true, backs: true, pad: true, margin: 0.5, mode: "vector", titleText: "", subtitle: "", author: "", copyText: null, guides: { safe: true, kdp: true, bleed: true, gutter: true }, spread: false }, d.book || {});
    d.book.guides = Object.assign({ safe: true, kdp: true, bleed: true, gutter: true }, d.book.guides || {});
    return d;
  }
  const newPage = (o) => Object.assign({ id: uid(), kind: "svg", name: "", svg: "", orig: null, fit: "fit", scale: 1, dx: 0, dy: 0, rot: 0, back: null }, o);

  /* ---------- svg text helpers ---------- */
  function cleanSvg(text) {
    let t = String(text || "").replace(/^\uFEFF/, "");
    if (!/<svg[\s>]/i.test(t)) throw new Error("not an SVG file");
    if (C.NEEDS_CLEAN.test(t)) {
      const doc = new DOMParser().parseFromString(t, "image/svg+xml"); if (doc.querySelector("parsererror")) throw new Error("this SVG could not be read");
      doc.querySelectorAll("script,foreignObject").forEach(n => n.remove());
      doc.querySelectorAll("*").forEach(n => [...n.attributes].forEach(a => { if (/^on/i.test(a.name)) n.removeAttribute(a.name); }));
      t = new XMLSerializer().serializeToString(doc.documentElement);
    }
    return t;
  }
  function ensureSize(text) {
    if (C.measure(text)) return text;
    const holder = document.createElement("div"); holder.style.cssText = "position:absolute;left:-99999px;top:0;visibility:hidden"; holder.innerHTML = text; document.body.appendChild(holder);
    try {
      const el = holder.querySelector("svg"), b = el.getBBox(); if (!b.width || !b.height) throw new Error("this SVG is empty");
      const tag = C.rootTag(text); return text.replace(tag, tag.replace(/<svg\b/i, `<svg viewBox="${b.x} ${b.y} ${b.width} ${b.height}"`));
    } finally { holder.remove(); }
  }
  const urls = new Map();
  function urlFor(page) {
    const c = urls.get(page.id);
    if (c && c.svg === page.svg) return c.url;
    if (c) URL.revokeObjectURL(c.url);
    const url = URL.createObjectURL(new Blob([page.svg], { type: "image/svg+xml" })); urls.set(page.id, { svg: page.svg, url }); return url;
  }

  const textUrls = new Map();
  function urlForText(svg) { let u = textUrls.get(svg); if (!u) { u = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" })); textUrls.set(svg, u); if (textUrls.size > 200) { const k = textUrls.keys().next().value; URL.revokeObjectURL(textUrls.get(k)); textUrls.delete(k); } } return u; }

  /* ---------- adding pages ---------- */
  async function addFiles(files, atIndex) {
    const all = Array.from(files || []), svgs = all.filter(f => /\.svg$/i.test(f.name) || f.type === "image/svg+xml");
    const skipped = all.filter(f => !svgs.includes(f)).filter(f => !/^\./.test(f.name));
    if (!svgs.length) { M.api.toast(skipped.length ? "No SVG files found (" + skipped.length + " other file" + (skipped.length === 1 ? "" : "s") + " skipped)." : "No SVG files found."); return; }
    svgs.sort((a, b) => C.naturalCompare(a.name, b.name));
    snapshot(); const add = []; let bad = [];
    for (const f of svgs) {
      try { add.push(newPage({ name: f.name, svg: ensureSize(cleanSvg(await f.text())) })); }
      catch (e) { bad.push(f.name + " (" + (e.message || "unreadable") + ")"); }
    }
    const at = atIndex == null ? M.st.pages.length : atIndex;
    M.st.pages.splice(at, 0, ...add);
    if (add.length) { M.sel = new Set([add[0].id]); M.cur = seqIndexOfPage(add[0].id); }
    let msg = "Added " + add.length + " SVG page" + (add.length === 1 ? "" : "s") + " in filename order.";
    if (skipped.length) msg += " Skipped " + skipped.length + " non-SVG file" + (skipped.length === 1 ? "" : "s") + ".";
    if (bad.length) msg += " Could not read: " + bad.join(", ") + ".";
    M.notice = msg; M.api.toast(msg); commit();
  }
  async function walkEntry(entry, out) {
    if (entry.isFile) await new Promise(r => entry.file(f => { out.push(f); r(); }, r));
    else if (entry.isDirectory) { const rd = entry.createReader(); for (;;) { const b = await new Promise(r => rd.readEntries(r, () => r([]))); if (!b.length) break; for (const e of b) await walkEntry(e, out); } }
  }
  const insertAt = () => { const ids = selIds(); if (!ids.length) return null; return Math.max(...ids.map(id => M.st.pages.findIndex(p => p.id === id))) + 1; };

  /* ---------- page list / selection ---------- */
  function layout() { return X().layout(M.project, M.st); }
  function seqIndexOfPage(id) { const L = layout(); const i = L.seq.findIndex(s => s.page && s.page.id === id && (s.type === "art" || s.type === "blank")); return Math.max(0, i); }
  const selIds = () => M.st.pages.filter(p => M.sel.has(p.id)).map(p => p.id);
  const selPages = () => M.st.pages.filter(p => M.sel.has(p.id));
  const curPage = () => { const L = layout(), s = L.seq[M.cur]; return s && s.page && (s.type === "art" || s.type === "blank") ? s.page : null; };
  function snapshot() { M.undo.push(M.st.pages.map(p => Object.assign({}, p))); if (M.undo.length > 25) M.undo.shift(); }
  function undo() { const prev = M.undo.pop(); if (!prev) { M.api.toast("Nothing to undo."); return; } M.st.pages.length = 0; M.st.pages.push(...prev); M.sel = new Set([...M.sel].filter(id => prev.some(p => p.id === id))); commit(); }
  function commit() { M.api.changed(); const n = layout().count; if (M.cur >= n) M.cur = Math.max(0, n - 1); renderAll(); }

  function removeSel() {
    const ids = new Set(selIds()); if (!ids.size) return; snapshot();
    const first = M.st.pages.findIndex(p => ids.has(p.id)); M.st.pages = M.st.pages.filter(p => !ids.has(p.id)); M.project.data.svgpages.pages = M.st.pages;
    const nxt = M.st.pages[Math.min(first, M.st.pages.length - 1)]; M.sel = new Set(nxt ? [nxt.id] : []); M.cur = nxt ? seqIndexOfPage(nxt.id) : 0;
    M.api.toast("Removed " + ids.size + " page" + (ids.size === 1 ? "" : "s") + ". Your original files are untouched. (Ctrl/Cmd+Z undoes.)"); commit();
  }
  function duplicateSel() {
    const ps = selPages(); if (!ps.length) return; snapshot(); const at = insertAt(), copies = ps.map(p => Object.assign({}, p, { id: uid(), name: p.name.replace(/(\.svg)?$/i, " copy$1") }));
    M.st.pages.splice(at, 0, ...copies); M.sel = new Set(copies.map(c => c.id)); M.cur = seqIndexOfPage(copies[0].id); commit();
  }
  function insertBlank() { snapshot(); const p = newPage({ kind: "blank", name: "Blank page" }); M.st.pages.splice(insertAt() == null ? M.st.pages.length : insertAt(), 0, p); M.sel = new Set([p.id]); M.cur = seqIndexOfPage(p.id); commit(); }
  function move(dir) {
    const ids = selIds(); if (!ids.length) return; snapshot(); const pg = M.st.pages;
    if (dir < 0) for (let i = 1; i < pg.length; i++) { if (M.sel.has(pg[i].id) && !M.sel.has(pg[i - 1].id)) [pg[i - 1], pg[i]] = [pg[i], pg[i - 1]]; }
    else for (let i = pg.length - 2; i >= 0; i--) { if (M.sel.has(pg[i].id) && !M.sel.has(pg[i + 1].id)) [pg[i + 1], pg[i]] = [pg[i], pg[i + 1]]; }
    M.cur = seqIndexOfPage(ids[0]); commit();
  }
  function sortByName() { snapshot(); M.st.pages.sort((a, b) => C.naturalCompare(a.name, b.name)); M.api.toast("Pages sorted by filename."); commit(); }
  function dropPages(ids, targetPageId, after) {
    if (ids.includes(targetPageId)) return; snapshot();
    const moving = M.st.pages.filter(p => ids.includes(p.id)), rest = M.st.pages.filter(p => !ids.includes(p.id));
    let at = targetPageId == null ? (after ? rest.length : 0) : rest.findIndex(p => p.id === targetPageId) + (after ? 1 : 0);
    rest.splice(at, 0, ...moving); M.st.pages.length = 0; M.st.pages.push(...rest); M.cur = seqIndexOfPage(ids[0]); commit();
  }

  /* ---------- sheet drawing (thumbs + stage) ---------- */
  function htmlSurface(el, scale) {
    const cv = document.createElement("canvas").getContext("2d"), wr = X().canvasSurface(cv, M.fonts || { head: "sans-serif", body: "sans-serif" }, scale);
    return {
      wrap: wr.wrap,
      text(str, x, y, o) {
        const s = document.createElement("div"), px = o.size * scale / 72; s.textContent = str;
        s.style.cssText = `position:absolute;white-space:pre;font:${px}px/1 ${(M.fonts || {})[o.font] || "sans-serif"};color:${o.color};left:${x * scale}px;top:${y * scale - px * 0.82}px;` + (o.align === "center" ? "transform:translateX(-50%);" : "");
        el.appendChild(s);
      }
    };
  }
  function sheetEl(i, L, scale, guides) {
    const s = L.seq[i], bx = L.boxFor(i), el = document.createElement("div");
    el.className = "sp-sheet"; el.style.width = L.sheet.w * scale + "px"; el.style.height = L.sheet.h * scale + "px";
    const clip = document.createElement("div"); clip.className = "sp-clip"; el.appendChild(clip);
    if (s && s.type === "art" && s.page) {
      const a = X().artInfo(s.page);
      if (a) {
        const pl = C.place(a, s.page, bx), im = document.createElement("img");
        im.src = urlFor(s.page); im.alt = ""; im.draggable = false;
        im.style.cssText = `position:absolute;left:${(pl.cx - pl.w / 2) * scale}px;top:${(pl.cy - pl.h / 2) * scale}px;width:${pl.w * scale}px;height:${pl.h * scale}px;transform:rotate(${pl.rot}deg)`;
        clip.appendChild(im);
      } else { clip.innerHTML = '<div class="sp-bad">Can’t read this SVG’s size</div>'; }
    } else if (s && (s.type === "title" || s.type === "copyright")) X().drawFront(htmlSurface(clip, scale), s.type, L, i);
    for (const it of X().overlaysFor(L, i)) {
      if (it.type === "text") htmlSurface(clip, scale).text(it.text, it.x, it.y, it);
      else { const f = X().fitBox(it.svg, it); if (!f) continue; const im = document.createElement("img"); im.src = urlForText(it.svg); im.alt = ""; im.draggable = false; im.style.cssText = `position:absolute;left:${f.x * scale}px;top:${f.y * scale}px;width:${f.w * scale}px;height:${f.h * scale}px`; clip.appendChild(im); }
    }
    if (guides) {
      const g = M.st.book.guides, add = (cls, r) => { const d = document.createElement("div"); d.className = "sp-g " + cls; d.style.cssText = `left:${r.x * scale}px;top:${r.y * scale}px;width:${r.w * scale}px;height:${r.h * scale}px`; el.appendChild(d); return d; };
      if (g.gutter) { const t = bx.trim, w = bx.inside; add("sp-gut", { x: bx.recto ? t.x : t.x + t.w - w, y: t.y, w, h: t.h }); }
      if (g.bleed && L.bleed) { add("sp-bleed", { x: 0, y: 0, w: L.sheet.w, h: L.sheet.h }); }
      add("sp-trim", bx.trim);
      if (g.kdp) add("sp-kdp", bx.kdp);
      if (g.safe) add("sp-safe", bx.safe);
    } else if (L.bleed) { const d = document.createElement("div"); d.className = "sp-g sp-trim sp-trim-thin"; const t = bx.trim; d.style.cssText = `left:${t.x * scale}px;top:${t.y * scale}px;width:${t.w * scale}px;height:${t.h * scale}px`; el.appendChild(d); }
    return el;
  }
  const label = (s) => s.type === "title" ? "Title page" : s.type === "copyright" ? "Copyright page" : s.type === "back" ? "Blank back" : s.type === "pad" ? "Blank (auto)" : s.type === "blank" ? (s.page.name || "Blank page") : (s.page.name || "Page");

  /* ---------- rendering ---------- */
  const $ = (sel) => M.root.querySelector(sel);
  function renderAll() { if (!M || !M.root || !M.root.isConnected) return; renderPanel(); renderStage(); renderInspector(); renderBar(); }

  function renderBar() {
    const L = layout(), n = M.st.pages.length, arts = L.seq.filter(s => s.type === "art").length;
    $("#spSummary").textContent = n ? `${L.count} pages · ${arts} artwork · ${L.trim.label}${L.bleed ? " · with bleed" : ""} · gutter ${L.boxFor(0).inside} in` : "No pages yet";
    ["spDup", "spDel", "spUp", "spDown"].forEach(id => { $("#" + id).disabled = !M.sel.size; });
    $("#spUndo").disabled = !M.undo.length; $("#spSort").disabled = n < 2;
    $("#spExport").disabled = !arts; $("#spInterior").disabled = !arts;
    $("#spNotice").textContent = M.notice || "";
  }

  function renderPanel() {
    const L = layout(), list = $("#spList"), keep = list.scrollTop; list.innerHTML = "";
    if (!M.st.pages.length) { list.innerHTML = `<div class="sp-empty"><div class="sp-bigico">📐</div><b>Drop SVG files or a whole folder here</b><p>Each SVG becomes one page. They stay editable vector art — nothing is turned into a picture until you export.</p></div>`; return; }
    const scale = 96 / Math.max(L.sheet.w, 6);
    L.seq.forEach((s, i) => {
      const item = document.createElement("div"), own = s.page && (s.type === "art" || s.type === "blank");
      item.className = "sp-item " + s.type + (i === M.cur ? " cur" : "") + (own && M.sel.has(s.page.id) ? " sel" : "");
      item.dataset.i = i; if (own) { item.draggable = true; item.dataset.pid = s.page.id; }
      const th = document.createElement("div"); th.className = "sp-th"; th.appendChild(sheetEl(i, L, s.type === "art" || own ? scale : scale * 0.7, false)); item.appendChild(th);
      const meta = document.createElement("div"); meta.className = "sp-meta";
      const num = `<span class="sp-no">${i + 1}${s.recto ? "" : ""}</span>`;
      let extra = "";
      if (s.type === "art") {
        const info = C.analyze(s.page.svg), flags = [];
        if (s.page.orig) flags.push('<span class="sp-b ed" title="You changed this SVG. Revert to put the original back.">edited</span>');
        if (info.hasImage) flags.push('<span class="sp-b bad" title="Contains a picture, so it is not pure vector">has picture</span>');
        else if (info.hasColour) flags.push('<span class="sp-b warn" title="Not just black and white: ' + esc(info.colours.join(", ")) + '">colour</span>');
        const back = s.page.back == null ? M.st.book.backs !== false : s.page.back;
        extra = `<div class="sp-flags">${flags.join("")}<button type="button" class="sp-bk ${back ? "on" : ""}" data-act="back" title="Blank page behind this one">${back ? "▮ blank back" : "▯ no back"}</button></div>`;
      }
      meta.innerHTML = `${num}<div class="sp-name" title="${esc(label(s))}">${esc(label(s))}</div><div class="sp-sub">${s.recto ? "right" : "left"} page</div>${extra}`;
      item.appendChild(meta); list.appendChild(item);
    });
    list.scrollTop = keep;
  }

  function renderStage() {
    const L = layout(), st = $("#spStage"); st.innerHTML = "";
    if (!L.count) { st.innerHTML = '<div class="sp-empty big">Your pages appear here, at true trim size, with the margins and bleed drawn on.</div>'; $("#spStageHead").textContent = ""; return; }
    const spread = M.st.book.spread, i = Math.min(M.cur, L.count - 1);
    const scale = Math.min(spread ? 36 : 60, 560 / L.sheet.h);
    const pair = spread ? (i === 0 ? [null, 0] : i % 2 === 1 ? [i, i + 1 < L.count ? i + 1 : null] : [i - 1, i]) : [i];
    const row = document.createElement("div"); row.className = "sp-spread";
    for (const k of pair) {
      if (k == null) { const g = document.createElement("div"); g.className = "sp-ghost"; g.style.width = L.sheet.w * scale + "px"; g.style.height = L.sheet.h * scale + "px"; row.appendChild(g); continue; }
      const wrap = document.createElement("div"); wrap.className = "sp-sheetwrap" + (k === i ? " on" : ""); wrap.dataset.i = k; wrap.appendChild(sheetEl(k, L, scale, true));
      const cap = document.createElement("div"); cap.className = "sp-cap"; cap.textContent = "Page " + (k + 1) + " · " + (k % 2 === 0 ? "right" : "left"); wrap.appendChild(cap); row.appendChild(wrap);
    }
    st.appendChild(row);
    const s = L.seq[i], b = L.boxFor(i);
    $("#spStageHead").innerHTML = `<b>${esc(label(s))}</b> · page ${i + 1} of ${L.count} · trim ${L.trim.w} × ${L.trim.h} in${L.bleed ? ` · sheet ${+L.sheet.w.toFixed(3)} × ${+L.sheet.h.toFixed(3)} in` : ""}`;
    M.root.querySelectorAll("[data-guide]").forEach(c => { c.checked = !!M.st.book.guides[c.dataset.guide]; });
    const sp = $("#spSpread"); if (sp) sp.checked = !!M.st.book.spread;
  }

  const seg = (name, val, opts) => `<div class="sp-seg" data-seg="${name}">${opts.map(o => `<button type="button" data-v="${o[0]}" class="${String(val) === String(o[0]) ? "on" : ""}">${o[1]}</button>`).join("")}</div>`;
  function renderInspector() {
    const L = layout(), el = $("#spInspector"), tab = M.tab; el.innerHTML = "";
    $("#spTabs").querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.tab === tab));
    if (tab === "book") return renderBook(el, L);
    const s = L.seq[M.cur], ps = selPages().filter(p => p.kind === "svg");
    if (!s) { el.innerHTML = '<p class="sp-hint">Add some SVG pages to begin.</p>'; return; }
    if (s.type === "title" || s.type === "copyright" || s.type === "back" || s.type === "pad") {
      el.innerHTML = s.type === "title" || s.type === "copyright" ? `<p class="sp-hint"><b>${label(s)}</b> is made for you. Change its words in the <a href="#" data-tab="book">Book tab</a>.</p>` : `<p class="sp-hint"><b>${label(s)}</b>: ${s.type === "back" ? "the empty page behind an artwork. Turn it on or off with the “blank back” button on the artwork’s thumbnail, or for every page in the Book tab." : "added so artwork lands on right-hand pages and the book reaches KDP’s 24-page minimum."}</p>`;
      el.querySelectorAll("[data-tab]").forEach(a => a.addEventListener("click", (e) => { e.preventDefault(); M.tab = "book"; renderInspector(); })); return;
    }
    if (s.type === "blank") { el.innerHTML = `<p class="sp-hint"><b>Blank page.</b> It stays empty. Use ▲ ▼ or drag it to move it.</p>`; return; }
    const p = s.page, many = ps.length > 1, info = C.analyze(p.svg), meas = C.measure(p.svg);
    const raw = many ? ps[0] : p;
    const checks = [];
    checks.push(info.hasImage ? '<li class="bad">Contains an embedded picture — it will print, but it is not vector.</li>' : '<li class="ok">Pure vector shapes' + (info.hasText ? " and live text" : "") + ".</li>");
    checks.push(info.hasColour ? `<li class="warn">Has colour (${esc(info.colours.slice(0, 3).join(", "))}). Fine for a book, but not plain black line art.</li>` : '<li class="ok">Black and white only.</li>');
    if (meas) checks.push(`<li class="mute">${+meas.w.toFixed(2)} × ${+meas.h.toFixed(2)} in natural · ${info.shapes} shapes · ${(info.bytes / 1024).toFixed(0)} KB</li>`);
    el.innerHTML = `
      <h4>${many ? ps.length + " pages selected" : esc(p.name)}</h4>
      ${many ? "" : `<ul class="sp-checks">${checks.join("")}</ul>`}
      <div class="sp-lbl">Fit on the page</div>
      ${seg("fit", raw.fit, [["fit", "Fit in safe area"], ["fill", "Fill page"], ["centre", "Actual size"]])}
      <label class="sp-row"><span>Size</span><input type="range" min="20" max="250" step="1" data-k="scale" value="${Math.round(raw.scale * 100)}"><output>${Math.round(raw.scale * 100)}%</output></label>
      <label class="sp-row"><span>Move across</span><input type="number" step="0.05" data-k="dx" value="${+raw.dx.toFixed(3)}"><em>in</em></label>
      <label class="sp-row"><span>Move down</span><input type="number" step="0.05" data-k="dy" value="${+raw.dy.toFixed(3)}"><em>in</em></label>
      <div class="sp-btns"><button type="button" data-act="rotl">⟲ Turn left</button><button type="button" data-act="rotr">⟳ Turn right</button><button type="button" data-act="reset">Reset</button></div>
      <hr>
      <div class="sp-btns col">
        <button type="button" class="sp-primary" data-act="sketch" ${many ? "disabled" : ""}>✏️ Edit in Sketchpad</button>
        <button type="button" data-act="replace" ${many ? "disabled" : ""}>🔄 Replace with another SVG…</button>
        <button type="button" data-act="download" ${many ? "disabled" : ""}>💾 Download this SVG</button>
        <button type="button" data-act="revert" ${!many && p.orig ? "" : "disabled"}>↩ Revert to the SVG I imported</button>
      </div>
      <details class="sp-code" ${many ? "hidden" : ""}><summary>Edit SVG code</summary><textarea spellcheck="false" id="spCode">${esc(p.svg.length > 250000 ? "" : p.svg)}</textarea>${p.svg.length > 250000 ? '<p class="sp-hint">This SVG is too big to show here. Use Edit in Sketchpad.</p>' : ""}<div class="sp-btns"><button type="button" data-act="applycode">Apply code</button></div></details>
      <p class="sp-hint">Your original file is never changed. The copy inside this book is what you edit. “Fill page” runs to the edge of the sheet, so turn on bleed for it.</p>`;
  }

  function renderBook(el, L) {
    const b = M.st.book, k = K();
    const ex = X().bookOf(M.project, M.st);
    el.innerHTML = `
      <h4>Book size</h4>
      <label class="sp-row"><span>Trim size</span><select data-p="trimId">${k.TRIMS.map(t => `<option value="${t.id}" ${t.id === M.project.trimId ? "selected" : ""}>${esc(t.label)}</option>`).join("")}</select></label>
      <label class="sp-row"><span>Bleed</span><span class="sp-grow"><input type="checkbox" data-p="bleed" ${M.project.bleed ? "checked" : ""}> Artwork runs off the edge (adds 0.125 in)</span></label>
      <label class="sp-row"><span>Paper</span><select data-p="paper"><option value="white" ${M.project.paper === "white" ? "selected" : ""}>White</option><option value="cream" ${M.project.paper === "cream" ? "selected" : ""}>Cream</option></select></label>
      <label class="sp-row"><span>Safe margin</span><input type="number" step="0.05" min="0.25" max="2" data-b="margin" value="${b.margin}"><em>in</em></label>
      <p class="sp-hint">Gutter (inside edge) for ${L.count} pages: <b>${L.boxFor(0).inside} in</b>, set by KDP’s page-count rules. Outside margin is at least 0.25 in. Sheet: <b>${+L.sheet.w.toFixed(3)} × ${+L.sheet.h.toFixed(3)} in</b>.</p>
      <h4>Pages</h4>
      <label class="sp-chk"><input type="checkbox" data-b="backs" ${b.backs !== false ? "checked" : ""}> Blank back behind every artwork</label>
      <label class="sp-chk"><input type="checkbox" data-b="pad" ${b.pad !== false ? "checked" : ""}> Add blank pages up to KDP’s 24-page minimum</label>
      <h4>Title page</h4>
      <label class="sp-chk"><input type="checkbox" data-b="frontTitle" ${b.frontTitle !== false ? "checked" : ""}> Include a title page</label>
      <label class="sp-row"><span>Title</span><input type="text" data-b="titleText" value="${esc(b.titleText)}" placeholder="${esc(ex.titleText || "My Colouring Book")}"></label>
      <label class="sp-row"><span>Subtitle</span><input type="text" data-b="subtitle" value="${esc(b.subtitle)}"></label>
      <label class="sp-row"><span>Author</span><input type="text" data-b="author" value="${esc(b.author)}"></label>
      <h4>Copyright page</h4>
      <label class="sp-chk"><input type="checkbox" data-b="frontCopy" ${b.frontCopy !== false ? "checked" : ""}> Include a copyright page</label>
      <textarea class="sp-copy" data-b="copyText" rows="7">${esc(ex.copyText)}</textarea>
      <h4>Export</h4>
      <div class="sp-lbl">PDF type</div>
      ${seg("mode", b.mode, [["vector", "Vector (sharpest)"], ["raster", "300 DPI pictures"]])}
      <p class="sp-hint">Vector keeps every line as a true curve and embeds the fonts. 300 DPI pictures turn each page into a 300 DPI image, for printers that prefer that.</p>`;
  }

  /* ---------- actions ---------- */
  function applyPlace(fn) { const ps = selPages().filter(p => p.kind === "svg"); if (!ps.length) return; ps.forEach(fn); M.api.changed(); renderPanel(); renderStage(); renderBar(); }
  function onInspectorInput(e) {
    const t = e.target, k = t.dataset.k;
    if (k) { const v = Number(t.value); applyPlace(p => { if (k === "scale") p.scale = Math.max(0.1, v / 100); else p[k] = isFinite(v) ? v : 0; }); if (k === "scale") { const o = t.parentNode.querySelector("output"); if (o) o.textContent = Math.round(v) + "%"; } return; }
    if (t.dataset.p) { const key = t.dataset.p; if (key === "trimId") M.st.trimInit = true; M.project[key] = t.type === "checkbox" ? t.checked : t.value; commit(); return; }
    if (t.dataset.b) { const key = t.dataset.b; let v = t.type === "checkbox" ? t.checked : t.type === "number" ? Number(t.value) : t.value; if (key === "margin") v = Math.max(0.25, v || 0.5); M.st.book[key] = v; M.api.changed(); if (t.type === "checkbox" || t.tagName === "SELECT") { renderAll(); } else { renderPanel(); renderStage(); renderBar(); } }
  }
  async function act(name) {
    const p = curPage(), ps = selPages();
    if (name === "rotl" || name === "rotr") return applyPlace(q => { q.rot = C.normRot((q.rot || 0) + (name === "rotr" ? 90 : -90)); });
    if (name === "reset") return applyPlace(q => { q.fit = "fit"; q.scale = 1; q.dx = 0; q.dy = 0; q.rot = 0; });
    if (!p || p.kind !== "svg") return;
    if (name === "sketch") {
      const ok = CBB.SvgPagesBridge.edit(p, (id, svg, nm) => {
        const pg = M.st.pages.find(x => x.id === id); if (!pg) { M.api.toast("That page is no longer in the book."); return; }
        try { snapshot(); if (!pg.orig) pg.orig = pg.svg; pg.svg = ensureSize(cleanSvg(svg)); M.api.toast("Updated “" + pg.name + "” from the Sketchpad ✨"); commit(); } catch (e) { M.api.toast("Could not use the edited SVG: " + e.message); }
      });
      M.api.toast(ok ? "Opening the Sketchpad… draw, then press “Send back to Book Builder” there." : "Your browser blocked the new tab. Allow pop-ups for this site, or use Download this SVG.");
    } else if (name === "replace") { M.replaceFor = p.id; $("#spReplace").click(); }
    else if (name === "download") { M.api.download(new Blob([p.svg], { type: "image/svg+xml" }), p.name.replace(/(\.svg)?$/i, ".svg")); }
    else if (name === "revert") { if (p.orig) { snapshot(); p.svg = p.orig; p.orig = null; M.api.toast("Back to the SVG you imported."); commit(); } }
    else if (name === "applycode") {
      try { const t = ensureSize(cleanSvg($("#spCode").value)); const d = new DOMParser().parseFromString(t, "image/svg+xml"); if (d.querySelector("parsererror")) throw new Error("the code has a mistake in it"); snapshot(); if (!p.orig) p.orig = p.svg; p.svg = t; M.api.toast("SVG code applied."); commit(); }
      catch (e) { M.api.toast("Could not apply: " + e.message); }
    }
  }
  function setStatus(msg, bad) { const s = $("#spStatus"); if (s) { s.textContent = msg || ""; s.className = "sp-status" + (bad ? " bad" : ""); } }
  async function doExport() {
    $("#spExport").disabled = true; const mode = M.st.book.mode;
    try {
      const r = await X().exportBookPdf(M.project, M.st, { mode, onProgress: (i, n) => setStatus("Building page " + i + " of " + n + "…") });
      M.api.download(r.blob, r.name);
      setStatus(""); M.last = r;
      M.notice = "Saved " + r.name + " — " + r.pages + " pages, " + (mode === "vector" ? "vector" : "300 DPI pictures") + ", " + (r.blob.size / 1048576).toFixed(1) + " MB." + (r.problems.length ? " Problems: " + r.problems.join("; ") : "") + (!M.st.book.titleText && !(M.project.name && M.project.name !== "Untitled book") ? " The title page still says “My Colouring Book”. Change it any time in the Book tab, then export again." : "");
      M.api.toast("Saved " + r.name);
      try { CBB.Project.moduleData(M.project, "book-wizard").exportedInterior = true; } catch (e) {}
    } catch (e) { setStatus(e.message || "Could not export the PDF.", true); M.api.toast(e.message || "Could not export the PDF."); }
    renderBar();
  }
  async function doInterior() {
    $("#spInterior").disabled = true;
    try { const r = await X().addToInterior(M.project, M.st, (i, n) => setStatus("Rendering page " + i + " of " + n + "…")); setStatus(""); M.api.changed(); M.notice = "Added " + r.pages + " pages to your Interior as 300 DPI pictures (replacing any earlier ones from here). The top “Export interior PDF” button now uses them."; M.api.toast("Added to your Interior ✨"); }
    catch (e) { setStatus(e.message || "Could not add the pages.", true); }
    renderBar();
  }

  /* ---------- mount ---------- */
  function mount(container, project, api) {
    const st = ensure(project);
    /* a fresh artboard book starts at KDP 8 × 10 in, no bleed (only when nothing else is in this project yet) */
    if (!st.pages.length && !st.trimInit) { st.trimInit = true; if (!(project.sections || []).length) { project.trimId = "8x10"; project.bleed = false; } }
    M = { project, api, st, root: null, sel: new Set(), cur: 0, tab: "page", undo: [], notice: "", fonts: null, replaceFor: null };
    if (st.pages.length) { M.sel = new Set([st.pages[0].id]); M.cur = seqIndexOfPage(st.pages[0].id); }
    container.innerHTML = `
    <div class="view sp">
      <div class="sp-hero"><h3>📐 Artboards <small>build a book from SVG pages</small></h3><p>Drop in SVGs or a folder. Each one is a page you can move, resize, edit in the Sketchpad and swap. Nothing becomes a picture until you export.</p></div>
      <div class="sp-toolbar">
        <label class="btn sp-primary">＋ Add SVGs<input type="file" id="spFiles" accept=".svg,image/svg+xml" multiple hidden></label>
        <label class="btn">📁 Add a folder<input type="file" id="spFolder" webkitdirectory directory multiple hidden></label>
        <button type="button" id="spBlank">Insert blank page</button>
        <button type="button" id="spDup">Duplicate</button>
        <button type="button" id="spDel" class="sp-danger">Delete</button>
        <button type="button" id="spUp" title="Move earlier">▲</button><button type="button" id="spDown" title="Move later">▼</button>
        <button type="button" id="spSort">A→Z by filename</button>
        <button type="button" id="spUndo">↶ Undo</button>
        <span class="sp-grow"></span>
        <span id="spSummary" class="sp-summary"></span>
        <button type="button" id="spInterior" title="Turn the pages into 300 DPI pictures inside your Interior, so the top Export button can use them">Use in Interior…</button>
        <button type="button" id="spSave">Save</button>
        <button type="button" id="spExport" class="sp-go">⬇ Export book PDF</button>
      </div>
      <div id="spNotice" class="sp-notice"></div><div id="spStatus" class="sp-status"></div>
      <input type="file" id="spReplace" accept=".svg,image/svg+xml" hidden>
      <div class="sp-cols">
        <aside class="sp-panel"><div class="sp-phead">Pages</div><div id="spList" class="sp-list" tabindex="0"></div></aside>
        <main class="sp-main">
          <div id="spStageHead" class="sp-stagehead"></div>
          <div id="spStage" class="sp-stage"></div>
          <div class="sp-guides"><span>Show:</span>
            <label><input type="checkbox" data-guide="safe"> Safe area</label><label><input type="checkbox" data-guide="kdp"> KDP minimum margin</label><label><input type="checkbox" data-guide="gutter"> Gutter</label><label><input type="checkbox" data-guide="bleed"> Bleed</label>
            <label class="sp-sp"><input type="checkbox" id="spSpread"> Facing pages</label></div>
        </main>
        <aside class="sp-insp"><div class="sp-tabs" id="spTabs"><button type="button" data-tab="page" class="on">Page</button><button type="button" data-tab="book">Book</button></div><div id="spInspector" class="sp-inspector"></div></aside>
      </div>
    </div>`;
    M.root = container.querySelector(".sp");
    const r = M.root;
    r.querySelector("#spFiles").addEventListener("change", e => { const f = e.target.files; addFiles(f, insertAt()); e.target.value = ""; });
    r.querySelector("#spFolder").addEventListener("change", e => { const f = Array.from(e.target.files); e.target.value = ""; addFiles(f, insertAt()); });
    r.querySelector("#spReplace").addEventListener("change", async e => {
      const f = e.target.files[0]; e.target.value = ""; const pg = M.st.pages.find(x => x.id === M.replaceFor); if (!f || !pg) return;
      try { const t = ensureSize(cleanSvg(await f.text())); snapshot(); if (!pg.orig) pg.orig = pg.svg; pg.svg = t; pg.name = f.name; M.api.toast("Replaced with " + f.name); commit(); } catch (err) { M.api.toast("Could not use that file: " + err.message); }
    });
    r.querySelector("#spBlank").onclick = insertBlank; r.querySelector("#spDup").onclick = duplicateSel; r.querySelector("#spDel").onclick = removeSel;
    r.querySelector("#spUp").onclick = () => move(-1); r.querySelector("#spDown").onclick = () => move(1); r.querySelector("#spSort").onclick = sortByName; r.querySelector("#spUndo").onclick = undo;
    r.querySelector("#spSave").onclick = () => { M.api.changed(); if (CBB.Save && CBB.Save.book) CBB.Save.book(); else M.api.toast("Save is not ready yet."); };
    r.querySelector("#spExport").onclick = doExport; r.querySelector("#spInterior").onclick = doInterior;
    r.querySelector("#spTabs").addEventListener("click", e => { const b = e.target.closest("button[data-tab]"); if (b) { M.tab = b.dataset.tab; renderInspector(); } });
    r.querySelectorAll("[data-guide]").forEach(c => c.addEventListener("change", () => { M.st.book.guides[c.dataset.guide] = c.checked; M.api.changed(); renderStage(); }));
    r.querySelector("#spSpread").addEventListener("change", e => { M.st.book.spread = e.target.checked; M.api.changed(); renderStage(); });
    const insp = r.querySelector("#spInspector");
    insp.addEventListener("input", e => { if (e.target.type === "range" || e.target.type === "number" || e.target.type === "text" || e.target.tagName === "TEXTAREA") onInspectorInput(e); });
    insp.addEventListener("change", e => { if (e.target.type === "checkbox" || e.target.tagName === "SELECT" || e.target.type === "number") onInspectorInput(e); });
    insp.addEventListener("click", e => { const b = e.target.closest("button[data-act]"), sg = e.target.closest(".sp-seg button");
      if (sg) { const name = sg.parentNode.dataset.seg; if (name === "fit") applyPlace(p => { p.fit = sg.dataset.v; }), renderInspector(); else if (name === "mode") { M.st.book.mode = sg.dataset.v; M.api.changed(); renderInspector(); } return; }
      if (b) act(b.dataset.act); });
    const list = r.querySelector("#spList");
    list.addEventListener("click", e => {
      const item = e.target.closest(".sp-item"); if (!item) return; const i = +item.dataset.i, L = layout(), s = L.seq[i];
      if (e.target.closest("[data-act=back]") && s.page) { s.page.back = !(s.page.back == null ? M.st.book.backs !== false : s.page.back); M.api.changed(); renderAll(); return; }
      M.cur = i;
      if (s.page && (s.type === "art" || s.type === "blank")) {
        const id = s.page.id;
        if (e.shiftKey && M.anchor) { const a = M.st.pages.findIndex(p => p.id === M.anchor), b = M.st.pages.findIndex(p => p.id === id); M.sel = new Set(M.st.pages.slice(Math.min(a, b), Math.max(a, b) + 1).map(p => p.id)); }
        else if (e.metaKey || e.ctrlKey) { if (M.sel.has(id)) M.sel.delete(id); else M.sel.add(id); M.anchor = id; }
        else { M.sel = new Set([id]); M.anchor = id; }
      } else M.sel = new Set();
      renderAll();
    });
    list.addEventListener("dragstart", e => { const item = e.target.closest(".sp-item[data-pid]"); if (!item) return; const id = item.dataset.pid; if (!M.sel.has(id)) { M.sel = new Set([id]); } M.dragIds = M.st.pages.filter(p => M.sel.has(p.id)).map(p => p.id); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", "cbb-pages"); item.classList.add("drag"); });
    list.addEventListener("dragend", () => { M.dragIds = null; list.querySelectorAll(".drag,.over-top,.over-bot").forEach(n => n.classList.remove("drag", "over-top", "over-bot")); });
    list.addEventListener("dragover", e => {
      if (!M.dragIds) return; e.preventDefault(); const item = e.target.closest(".sp-item"); list.querySelectorAll(".over-top,.over-bot").forEach(n => n.classList.remove("over-top", "over-bot"));
      if (item) { const rect = item.getBoundingClientRect(); item.classList.add(e.clientY < rect.top + rect.height / 2 ? "over-top" : "over-bot"); }
    });
    list.addEventListener("drop", e => {
      if (!M.dragIds) return; e.preventDefault(); const item = e.target.closest(".sp-item"), ids = M.dragIds; M.dragIds = null;
      if (!item) return dropPages(ids, null, true);
      const rect = item.getBoundingClientRect(), after = e.clientY >= rect.top + rect.height / 2, L = layout(), s = L.seq[+item.dataset.i];
      if (s.page) return dropPages(ids, s.page.id, after && s.type !== "back" ? true : s.type === "back" ? true : false);
      dropPages(ids, null, !(s.type === "title" || s.type === "copyright" || (s.type === "pad" && +item.dataset.i < 3)));
    });
    // dropping files (or folders) from the computer
    const zone = r.querySelector(".sp-cols");
    zone.addEventListener("dragover", e => { if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes("Files")) { e.preventDefault(); zone.classList.add("drop"); } });
    zone.addEventListener("dragleave", e => { if (e.target === zone) zone.classList.remove("drop"); });
    zone.addEventListener("drop", async e => {
      if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes("Files")) return; e.preventDefault(); zone.classList.remove("drop");
      const files = [], items = Array.from(e.dataTransfer.items || []), entries = items.map(it => it.webkitGetAsEntry && it.webkitGetAsEntry()).filter(Boolean);
      if (entries.length) for (const en of entries) await walkEntry(en, files); else files.push(...e.dataTransfer.files);
      addFiles(files, insertAt());
    });
    M.keyh = (e) => {
      if (!M.root || !M.root.isConnected) return; const tg = e.target && e.target.tagName; if (/INPUT|TEXTAREA|SELECT/.test(tg)) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") { e.preventDefault(); undo(); }
      else if (e.key === "Delete" || e.key === "Backspace") { if (M.sel.size) { e.preventDefault(); removeSel(); } }
      else if (e.key === "ArrowDown" || e.key === "ArrowUp") { const n = layout().count; M.cur = Math.max(0, Math.min(n - 1, M.cur + (e.key === "ArrowDown" ? 1 : -1))); const s = layout().seq[M.cur]; M.sel = s && s.page && (s.type === "art" || s.type === "blank") ? new Set([s.page.id]) : new Set(); e.preventDefault(); renderAll(); }
    };
    document.addEventListener("keydown", M.keyh);
    renderAll();
    X().ensureCanvasFonts().then(f => { if (M) { M.fonts = f; renderAll(); } }).catch(() => {});
    window.__svgpages = { get state() { return M && M.st; }, get ui() { return M; }, layout, addFiles, exportPdf: doExport };
  }
  function unmount() { if (M && M.keyh) document.removeEventListener("keydown", M.keyh); urls.forEach(c => URL.revokeObjectURL(c.url)); urls.clear(); M = null; }

  CBB.SvgPagesUI = { mount, unmount, cleanSvg, ensureSize, urlForText, refresh: () => { if (M) renderAll(); } };
})();
