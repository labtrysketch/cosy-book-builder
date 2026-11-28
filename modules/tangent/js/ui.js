/* Tangent library: UI */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  const ID = "tangent-library";
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  let M = null;
  const D = () => CBB.TangentDetect, Lb = () => CBB.TangentLib;

  const bookDest = () => ({ trim: CBB.KDP.trimById(M.project.trimId), bleed: !!M.project.bleed });
  const srcOf = e => ({ w: e.w, h: e.h, trim: e.trimId ? { w: e.trimW, h: e.trimH, id: e.trimId, label: e.trimW + " × " + e.trimH + " in" } : null, bleed: e.bleed });
  const trimLabel = e => e.trimId ? e.trimW + " × " + e.trimH + " in" : "Custom " + e.w + " × " + e.h + " in";
  const mb = n => n > 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.round(n / 1024) + " KB";

  async function refresh() { M.entries = await Lb().list(); renderFilters(); renderGrid(); renderMix(); }

  function filtered() {
    const f = M.filter, q = f.q.trim().toLowerCase();
    let a = M.entries.filter(e => (f.trim === "all" || (f.trim === "custom" ? !e.trimId : e.trimId === f.trim)) && (f.bleed === "all" || (f.bleed === "yes" ? e.bleed === true : e.bleed === false)) && (!q || (e.name + " " + e.file).toLowerCase().includes(q)));
    a = a.slice().sort((x, y) => f.sort === "pages" ? x.pages - y.pages : f.sort === "recent" ? y.added - x.added : x.name.localeCompare(y.name, undefined, { numeric: true }) || x.pages - y.pages);
    return a;
  }
  function renderFilters() {
    const sel = M.root.querySelector("#tlTrim"), trims = new Map();
    M.entries.forEach(e => trims.set(e.trimId || "custom", e.trimId ? e.trimW + " × " + e.trimH + " in" : "Other sizes"));
    const keys = [...trims.keys()].sort();
    sel.innerHTML = `<option value="all">All trim sizes (${M.entries.length})</option>` + keys.map(k => `<option value="${k}">${trims.get(k)} (${M.entries.filter(e => (e.trimId || "custom") === k).length})</option>`).join("");
    if (!trims.has(M.filter.trim) && M.filter.trim !== "all") M.filter.trim = "all";
    sel.value = M.filter.trim;
    M.root.querySelector("#tlCount").textContent = M.entries.length ? `${M.entries.length} template PDF${M.entries.length === 1 ? "" : "s"} saved · ${mb(M.entries.reduce((s, e) => s + e.size, 0))}` : "";
  }
  function renderGrid() {
    const g = M.root.querySelector("#tlGrid"), list = filtered(), dest = bookDest();
    if (!M.entries.length) { g.innerHTML = `<div class="tl-empty">Your library is empty.<br><small>Download PDFs from tangent.rocks, then drop them here. They stay on this computer and are ready every time you open the app.</small></div>`; return; }
    if (!list.length) { g.innerHTML = `<div class="tl-empty">Nothing matches those filters.</div>`; return; }
    g.innerHTML = list.map(e => {
      const mm = D().describeMismatch(srcOf(e), dest);
      return `<div class="tl-card" data-id="${e.id}">
        <div class="tl-th"><img alt="" src="${e.thumb}"></div>
        <div class="tl-name" title="${esc(e.file)}">${esc(e.name)}</div>
        <div class="tl-badges"><span class="tl-b">${esc(trimLabel(e))}</span><span class="tl-b ${e.bleed ? "bl" : ""}">${e.bleed === null ? "bleed unknown" : e.bleed ? "with bleed" : "no bleed"}</span><span class="tl-b pg">${e.pages} pages</span></div>
        <div class="tl-mm ${mm.level}">${mm.level === "ok" ? "✓ " : "⚠ "}${esc(mm.level === "ok" ? "fits your book" : mm.level === "warn" ? "bleed differs" : e.trimId ? "different trim" : "custom size")}</div>
        ${e.mixed ? '<div class="tl-mm warn">⚠ pages in this PDF have different sizes</div>' : ""}
        <div class="tl-acts"><button class="btn primary tl-mini" data-act="add">Add to book</button><button class="btn ghost tl-mini" data-act="ren" title="Rename">✎</button><button class="btn ghost tl-mini" data-act="del" title="Remove from library">🗑</button></div></div>`;
    }).join("");
  }

  /* ---------- the book mix ---------- */
  function renderMix() {
    const el = M.root.querySelector("#tlMix"), B = CBB.Builder, secs = M.project.sections, groups = new Map();
    secs.forEach(s => { if (s.opts && s.opts.src === "tangent" && !s.opts.pad) { const k = s.opts.tpl || "Tangent"; groups.set(k, (groups.get(k) || 0) + s.count); } });
    const total = B.pageCount(secs), tg = [...groups.values()].reduce((a, b) => a + b, 0);
    el.innerHTML = `<div><b>Your book: ${total} page${total === 1 ? "" : "s"}</b> · ${M.project.name || "Untitled book"} · ${CBB.KDP.trimById(M.project.trimId).label}${M.project.bleed ? " with bleed" : ""}</div>` +
      (groups.size ? `<div class="tl-chips">${[...groups].map(([k, n]) => `<span class="tl-chip">${esc(k)} <b>${n}</b> <button class="tl-x" data-rm="${esc(k)}" title="Remove these pages from the book">✕</button></span>`).join("")}</div><div class="tl-hint">${tg} of those pages come from Tangent templates. Reorder or edit them in the Interior tab.</div>` : `<div class="tl-hint">No Tangent pages in the book yet. Press “Add to book” on a template.</div>`);
  }

  /* ---------- add to book panel ---------- */
  function sectionLabel(s, i) {
    const t = s.opts && s.opts.src === "tangent" ? (s.opts.tpl || "Tangent") : s.type === "imported" ? (s.imageName || "imported page") : s.type;
    return `After section ${i + 1}: ${t} (${s.count} page${s.count === 1 ? "" : "s"})`;
  }
  function openAdd(id) {
    const e = M.entries.find(x => x.id === id); if (!e) return;
    M.cur = e; const p = M.root.querySelector("#tlAdd"), secs = M.project.sections;
    p.hidden = false;
    p.innerHTML = `<h4>Add “${esc(e.name)}” to your book <small>${esc(trimLabel(e))} · ${e.bleed ? "with bleed · " : e.bleed === false ? "no bleed · " : ""}${e.pages} pages</small></h4>
      <div class="tl-add-grid">
        <div class="tl-add-th"><img alt="" src="${e.thumb}"></div>
        <div>
          <label class="tl-row"><span>Pages</span><span class="tl-inl">from <input type="number" id="tlFrom" min="1" max="${e.pages}" value="1"> to <input type="number" id="tlTo" min="1" max="${e.pages}" value="${e.pages}"> <button class="btn ghost tl-mini" id="tlAll">All ${e.pages}</button></span></label>
          <label class="tl-row"><span>Where</span><select id="tlPos"><option value="end">At the end of the book</option><option value="start">At the very start</option>${secs.map((s, i) => `<option value="after:${i}">${esc(sectionLabel(s, i))}</option>`).join("")}</select></label>
          <label class="tl-row"><span>Right-hand start</span><span><input type="checkbox" id="tlRight" checked> add a blank page if needed so these pages start on the right</span></label>
          <div id="tlMm"></div>
          <div class="tl-note" id="tlWhere"></div>
          <div class="tl-btns"><button class="btn primary tl-go" id="tlDoAdd">Add pages to my book</button><button class="btn ghost" id="tlCancel">Cancel</button></div>
          <div class="tl-status" id="tlAddStatus"></div>
        </div></div>`;
    const $ = s => p.querySelector(s);
    const upd = () => { renderAddInfo(); };
    ["#tlFrom", "#tlTo"].forEach(s => $(s).addEventListener("input", upd)); $("#tlPos").onchange = upd; $("#tlRight").onchange = upd;
    $("#tlAll").onclick = () => { $("#tlFrom").value = 1; $("#tlTo").value = e.pages; upd(); };
    $("#tlCancel").onclick = () => { p.hidden = true; M.cur = null; };
    $("#tlDoAdd").onclick = doAdd;
    renderAddInfo(); p.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
  function range() {
    const e = M.cur, p = M.root.querySelector("#tlAdd");
    let a = Math.round(Number(p.querySelector("#tlFrom").value) || 1), b = Math.round(Number(p.querySelector("#tlTo").value) || e.pages);
    a = Math.max(1, Math.min(e.pages, a)); b = Math.max(1, Math.min(e.pages, b)); if (b < a) [a, b] = [b, a];
    return { from: a, to: b };
  }
  function insertIndex() {
    const v = M.root.querySelector("#tlPos").value;
    if (v === "start") return 0; if (v === "end") return M.project.sections.length;
    return Number(v.split(":")[1]) + 1;
  }
  function renderAddInfo() {
    if (!M.cur) return;
    const e = M.cur, p = M.root.querySelector("#tlAdd"), dest = bookDest(), mm = D().describeMismatch(srcOf(e), dest), r = range();
    const choice = p.querySelector('input[name="tlChoice"]:checked'), prev = choice ? choice.value : "adapt";
    let html = `<div class="tl-mm-box ${mm.level}">${mm.level === "ok" ? "✓ " : "⚠ "}${esc(mm.text)}`;
    if (mm.level !== "ok") {
      const canSwitch = e.trimId && CBB.KDP.TRIMS.some(t => t.id === e.trimId);
      const switchText = e.trimId && (!D().near(e.trimW, dest.trim.w) || !D().near(e.trimH, dest.trim.h))
        ? (canSwitch ? `Switch my book to ${trimLabel(e)}${e.bleed ? " with bleed" : ""}` : `My book can’t use ${trimLabel(e)} yet`)
        : `Switch my book to ${e.bleed ? "with" : "without"} bleed`;
      html += `<div class="tl-choices"><label><input type="radio" name="tlChoice" value="adapt" ${prev === "adapt" || !canSwitch ? "checked" : ""}> ${e.trimId && D().near(e.trimW, dest.trim.w) ? "Keep my book as it is and adjust the edges" : "Keep my book size and scale the pages to fit"}</label>
        ${e.trimId ? `<label><input type="radio" name="tlChoice" value="switch" ${prev === "switch" && canSwitch ? "checked" : ""} ${canSwitch ? "" : "disabled"}> ${esc(switchText)}</label>` : ""}</div>`;
    }
    html += "</div>"; p.querySelector("#tlMm").innerHTML = html;
    p.querySelectorAll('input[name="tlChoice"]').forEach(x => x.onchange = renderAddInfo);
    const idx = insertIndex(), start = CBB.Builder.pageCount(M.project.sections.slice(0, idx)), right = start % 2 === 0, keep = p.querySelector("#tlRight").checked;
    const n = r.to - r.from + 1;
    p.querySelector("#tlWhere").innerHTML = `Adds <b>${n}</b> page${n === 1 ? "" : "s"} (${r.from}–${r.to}) starting at page <b>${start + 1}</b>, a ${right ? "right" : "left"}-hand page.` +
      (!right && keep ? " A blank page goes in first so they start on the right." : !right ? " <span class=\"bad\">Tangent templates are made to start on a right-hand page, so gutter and page-number positions may swap.</span>" : "") +
      ` Book total after: <b>${CBB.Builder.pageCount(M.project.sections) + n + (!right && keep ? 1 : 0)}</b>.`;
  }
  async function doAdd() {
    const e = M.cur, p = M.root.querySelector("#tlAdd"), st = p.querySelector("#tlAddStatus"), btn = p.querySelector("#tlDoAdd");
    const { from, to } = range(), B = CBB.Builder, project = M.project;
    const choice = p.querySelector('input[name="tlChoice"]:checked'), sw = choice && choice.value === "switch";
    btn.disabled = true; st.classList.remove("bad");
    try {
      if (sw) {
        if (e.trimId && CBB.KDP.TRIMS.some(t => t.id === e.trimId)) project.trimId = e.trimId;
        if (e.bleed !== null) project.bleed = !!e.bleed;
      }
      const secs = project.sections, idx = insertIndex(), before = B.pageCount(secs.slice(0, idx)), keep = p.querySelector("#tlRight").checked;
      const needPad = before % 2 === 1 && keep, startIndex = before + (needPad ? 1 : 0);
      const dest = { trim: CBB.KDP.trimById(project.trimId), bleed: !!project.bleed, startIndex };
      const pages = await Lb().rasterise(e, from, to, dest, (i, n) => { st.textContent = `Reading page ${i} of ${n}…`; });
      const out = []; let last = null;
      if (needPad) out.push(B.newSection("blank", 1, { variant: "plain", opts: { src: "tangent", tpl: e.name, pad: true } }));
      const slug = e.name.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase();
      pages.forEach(pg => {
        if (last && last._h === pg.hash) { last.count++; return; }
        last = B.newSection("imported", 1, { image: pg.url, imageName: `tangent-${slug}-p${String(pg.srcPage).padStart(3, "0")}.jpg`, opts: { src: "tangent", tpl: e.name, srcId: e.id } });
        Object.defineProperty(last, "_h", { value: pg.hash, enumerable: false, writable: true });
        out.push(last);
      });
      secs.splice(idx, 0, ...out);
      project.sections = secs; M.api.changed();
      const total = B.pageCount(secs), added = pages.length + (needPad ? 1 : 0);
      st.textContent = `Added ${added} page${added === 1 ? "" : "s"} as ${out.length} section${out.length === 1 ? "" : "s"}. Your book now has ${total} pages.`;
      M.api.toast("Added " + added + " pages. Book is now " + total + " pages.");
      renderMix(); renderGrid(); renderAddInfo();
      M.root.querySelector("#tlAfter").hidden = false;
    } catch (err) { st.textContent = "Could not add: " + (err.message || err); st.classList.add("bad"); }
    btn.disabled = false;
  }

  /* ---------- adding files to the library ---------- */
  async function walkEntry(entry, out) {
    if (entry.isFile) await new Promise(r => entry.file(f => { out.push(f); r(); }, r));
    else if (entry.isDirectory) { const rd = entry.createReader(); for (;;) { const b = await new Promise(r => rd.readEntries(r, () => r([]))); if (!b.length) break; for (const x of b) await walkEntry(x, out); } }
  }
  async function ingest(files) {
    files = Array.from(files); if (!files.length) return;
    const st = M.root.querySelector("#tlStatus"); st.classList.remove("bad");
    const res = await Lb().addFiles(files, (i, n, name) => { st.textContent = `Reading ${i} of ${n}: ${name}`; });
    const bits = [];
    if (res.added.length) bits.push(`Added ${res.added.length} template${res.added.length === 1 ? "" : "s"}`);
    if (res.skipped.length) bits.push(`${res.skipped.length} already in the library`);
    if (res.failed.length) bits.push(`${res.failed.length} skipped (${res.failed.slice(0, 3).map(f => f.name + ": " + f.why).join(" · ")})`);
    st.textContent = bits.join(" · ") || "Nothing to add."; if (res.failed.length && !res.added.length) st.classList.add("bad");
    M.lastResult = res; await refresh();
  }

  function mount(container, project, api) {
    M = { root: container, project, api, entries: [], filter: { trim: "all", bleed: "all", q: "", sort: "name" }, cur: null };
    container.innerHTML = `<div class="view tl">
      <div class="tl-hero"><h3>📚 Tangent Library</h3><p>Keep your downloaded Tangent Templates PDFs here, then mix pages from several templates into one book.</p></div>
      <div class="tl-card2 tl-drop" id="tlDrop">
        <input type="file" id="tlFiles" accept=".pdf,application/pdf" multiple hidden><input type="file" id="tlFolder" webkitdirectory multiple hidden>
        <div class="tl-drop-t">Drop your Tangent PDFs (or a whole folder) here</div>
        <div class="tl-btns"><button class="btn primary" id="tlPick">＋ Choose PDFs</button><button class="btn ghost" id="tlPickDir">📁 Choose a folder</button><span class="tl-status" id="tlStatus"></span></div>
        <div class="tl-hint">I read each PDF’s page size and page count, work out the trim size and whether it has bleed, name it from the file name, and save it here. Zip files and InDesign/Illustrator files aren’t needed.</div>
      </div>
      <div class="tl-card2 tl-mix" id="tlMix"></div>
      <div class="tl-card2"><div class="tl-filters">
        <label>Trim <select id="tlTrim"></select></label>
        <label>Bleed <select id="tlBleed"><option value="all">Any</option><option value="yes">With bleed</option><option value="no">No bleed</option></select></label>
        <label>Sort <select id="tlSort"><option value="name">Name</option><option value="pages">Page count</option><option value="recent">Newest</option></select></label>
        <input type="search" id="tlSearch" placeholder="Search templates…"><span class="tl-grow"></span><span class="tl-count" id="tlCount"></span></div>
        <div class="tl-grid" id="tlGrid"></div></div>
      <div class="tl-card2 tl-addp" id="tlAdd" hidden></div>
      <div class="tl-card2 tl-after" id="tlAfter" hidden>Pages added. <button class="btn ghost" id="tlSee">See the Interior</button> <button class="btn ghost" id="tlCover">Design the cover →</button></div>
    </div>`;
    const $ = s => container.querySelector(s);
    $("#tlPick").onclick = () => $("#tlFiles").click(); $("#tlPickDir").onclick = () => $("#tlFolder").click();
    $("#tlFiles").onchange = e => { ingest(e.target.files); e.target.value = ""; }; $("#tlFolder").onchange = e => { ingest(e.target.files); e.target.value = ""; };
    const drop = $("#tlDrop");
    ["dragenter", "dragover"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add("on"); }));
    drop.addEventListener("dragleave", e => { if (!drop.contains(e.relatedTarget)) drop.classList.remove("on"); });
    drop.addEventListener("drop", async e => {
      e.preventDefault(); drop.classList.remove("on");
      const items = e.dataTransfer.items ? Array.from(e.dataTransfer.items).map(i => i.webkitGetAsEntry && i.webkitGetAsEntry()).filter(Boolean) : [];
      if (items.some(i => i.isDirectory)) { const out = []; for (const en of items) await walkEntry(en, out); ingest(out); } else ingest(e.dataTransfer.files);
    });
    $("#tlTrim").onchange = e => { M.filter.trim = e.target.value; renderGrid(); }; $("#tlBleed").onchange = e => { M.filter.bleed = e.target.value; renderGrid(); };
    $("#tlSort").onchange = e => { M.filter.sort = e.target.value; renderGrid(); }; $("#tlSearch").oninput = e => { M.filter.q = e.target.value; renderGrid(); };
    $("#tlGrid").addEventListener("click", async e => {
      const card = e.target.closest(".tl-card"), act = e.target.dataset.act; if (!card || !act) return;
      const id = card.dataset.id, en = M.entries.find(x => x.id === id);
      if (act === "add") return openAdd(id);
      if (act === "ren") { const n = prompt("Name for this template:", en.name); if (n && n.trim()) { en.name = n.trim().slice(0, 80); await Lb().saveMeta(en); refresh(); } return; }
      if (act === "del") { if (confirm("Remove “" + en.name + "” from your library? Pages already in your book stay.")) { await Lb().remove(id); if (M.cur && M.cur.id === id) { $("#tlAdd").hidden = true; M.cur = null; } refresh(); } }
    });
    $("#tlMix").addEventListener("click", e => {
      const k = e.target.dataset && e.target.dataset.rm; if (k == null) return;
      if (!confirm("Remove all “" + k + "” pages from your book?")) return;
      project.sections = project.sections.filter(s => !(s.opts && s.opts.src === "tangent" && (s.opts.tpl || "Tangent") === k));
      api.changed(); renderMix(); if (M.cur) renderAddInfo();
    });
    $("#tlSee").onclick = () => api.navigate("interior"); $("#tlCover").onclick = () => (CBB.openCoverDesigner ? CBB.openCoverDesigner(project, api) : api.navigate("cover-designer"));
    window.__tlDebug = () => M;
    refresh();
  }
  function unmount() { M = null; }
  CBB.TangentUI = { mount, unmount, ID };
})();
