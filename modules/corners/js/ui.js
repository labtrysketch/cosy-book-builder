/* Page corners: UI. Scoped to .cn */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  const L = () => CBB.CornersLogic, C = () => CBB.SvgPagesCore, X = () => CBB.SvgPagesExport;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const uid = () => "fs" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  let M = null;

  const urls = new Map();
  function urlFor(svg) { let u = urls.get(svg); if (!u) { u = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" })); urls.set(svg, u); } return u; }
  function cleanFrame(text) { const U = CBB.SvgPagesUI; if (U && U.cleanSvg) return U.ensureSize(U.cleanSvg(text)); if (!/<svg[\s>]/i.test(text)) throw new Error("not an SVG"); return text.replace(/<script[\s\S]*?<\/script>/gi, ""); }
  const stem = (s) => String(s).replace(/\.[a-z0-9]+$/i, "");
  const natural = (a, b) => stem(a).localeCompare(stem(b), undefined, { numeric: true, sensitivity: "base" }) || String(a).localeCompare(String(b));

  function ensure(project) { if (!project.data) project.data = {}; const m = L().merge(project.data.corners); project.data.corners = m; return m; }
  function layout() { const sp = M.project.data && M.project.data.svgpages; if (!sp || !X()) return null; try { return X().layout(M.project, sp); } catch (e) { return null; } }
  function changed() { M.api.changed(); renderSummary(); renderPreview(true); if (CBB.SvgPagesUI && CBB.SvgPagesUI.refresh) { /* only repaints if Artboards is open */ CBB.SvgPagesUI.refresh(); } }

  /* ---------- frames ---------- */
  async function addFrames(files) {
    const all = Array.from(files || []), svgs = all.filter(f => /\.svg$/i.test(f.name) || f.type === "image/svg+xml");
    if (!svgs.length) { M.api.toast("No SVG files found."); return; }
    const add = [], bad = [];
    for (const f of svgs) { try { add.push({ name: f.name, svg: cleanFrame(await f.text()) }); } catch (e) { bad.push(f.name); } }
    const fr = M.st.flip.frames; fr.push(...add); fr.sort((a, b) => natural(a.name, b.name));
    M.st.flip.on = true; M.st.flip.setName = "";
    M.api.toast("Added " + add.length + " frame" + (add.length === 1 ? "" : "s") + " in filename order." + (bad.length ? " Could not read " + bad.length + "." : ""));
    M.k = 0; renderAll(); changed();
  }
  async function walk(entry, out) {
    if (entry.isFile) await new Promise(r => entry.file(f => { out.push(f); r(); }, r));
    else if (entry.isDirectory) { const rd = entry.createReader(); for (;;) { const b = await new Promise(r => rd.readEntries(r, () => r([]))); if (!b.length) break; for (const e of b) await walk(e, out); } }
  }
  function useFrames(frames, name) { M.st.flip.frames = frames.map(f => ({ name: f.name, svg: f.svg })); M.st.flip.setName = name || ""; M.st.flip.on = true; M.k = 0; renderAll(); changed(); }

  /* ---------- rendering ---------- */
  const $ = (s) => M.root.querySelector(s);
  function renderAll() { if (!M || !M.root || !M.root.isConnected) return; syncControls(); renderFrames(); renderSets(); renderSummary(); renderPreview(true); }
  function syncControls() {
    const n = M.st.numbers, f = M.st.flip;
    const setv = (id, v) => { const el = $("#" + id); if (!el) return; if (el.type === "checkbox") el.checked = !!v; else el.value = v; };
    setv("cnNumOn", n.on); setv("cnArtOnly", n.artOnly); setv("cnCentre", n.centre); setv("cnCount", n.count); setv("cnNumSize", n.size);
    setv("cnFlipOn", f.on); setv("cnApply", f.applyTo); setv("cnOver", f.overflow); setv("cnStart", f.start); setv("cnSize", f.size); setv("cnEdge", f.edge); setv("cnFps", f.fps);
    $("#cnNumBox").classList.toggle("off", !n.on); $("#cnFlipBox").classList.toggle("off", !f.on);
    $("#cnFpsO").textContent = f.fps + " per second";
  }
  function renderFrames() {
    const el = $("#cnFrames"), fr = M.st.flip.frames; el.innerHTML = "";
    if (!fr.length) { el.innerHTML = `<div class="cn-empty">No frames yet. Add your SVG frames (about 25), or start from the demo heart.</div>`; return; }
    fr.forEach((f, i) => { const d = document.createElement("div"); d.className = "cn-fr" + (i === M.cf ? " on" : ""); d.title = f.name; d.innerHTML = `<img alt="" src="${urlFor(f.svg)}"><span>${i + 1}</span><button type="button" class="cn-x" data-rm="${i}" title="Remove this frame">×</button>`; d.dataset.i = i; el.appendChild(d); });
    $("#cnFrameInfo").textContent = fr.length + " frame" + (fr.length === 1 ? "" : "s") + (M.st.flip.setName ? " · set “" + M.st.flip.setName + "”" : "");
  }
  async function renderSets() {
    const sel = $("#cnSets"), sets = await CBB.CornersStore.list(); if (!M) return;
    M.sets = sets; sel.innerHTML = `<option value="">Saved sets${sets.length ? "" : " (none yet)"}…</option>` + sets.map(s => `<option value="${s.id}">${esc(s.name)} · ${s.frames.length} frames</option>`).join("");
    $("#cnUse").disabled = $("#cnDelSet").disabled = true;
  }
  function renderSummary() {
    const lay = layout(), s = $("#cnSummary"), n = M.st.numbers, f = M.st.flip;
    if (!lay || !M.project.data.svgpages.pages.length) { s.innerHTML = `<b>No book yet.</b> Add your SVG pages in <a href="#" data-go="svgpages">Artboards</a>; these settings will apply to every page in one go.`; wire(s); return; }
    const parts = [];
    if (n.on) { const c = lay.seq.filter((x, i) => L().numberFor(lay.seq, i, n) != null).length; parts.push(c + " page number" + (c === 1 ? "" : "s") + (n.centre ? " at the bottom centre" : " in the top outer corner")); }
    if (f.on && f.frames.length) { const el = L().eligible(lay.seq, f.applyTo), used = new Set(el.map((_, k) => L().frameIndex(k, f.frames.length, f.overflow, f.start)).filter(x => x >= 0)); parts.push(el.length + " page" + (el.length === 1 ? "" : "s") + " with a flip-book frame (" + used.size + " of " + f.frames.length + " frames used)"); }
    s.innerHTML = parts.length ? `<b>In your book:</b> ${parts.join(" · ")}. See them in <a href="#" data-go="svgpages">Artboards</a>, then Export book PDF.` : `Tick a box to add something to every page at once.`;
    wire(s);
  }
  function wire(el) { el.querySelectorAll("[data-go]").forEach(a => a.addEventListener("click", e => { e.preventDefault(); M.api.navigate(a.dataset.go); })); }

  /* ---------- preview player ---------- */
  function previewGeom() {
    const lay = layout(), K = CBB.KDP, trim = lay ? lay.trim : K.trimById(M.project.trimId), bleed = lay ? lay.bleed : !!M.project.bleed;
    const total = lay ? lay.count : 24, i = 2, bx = C().boxes(trim, bleed, i, Math.max(24, total), (lay ? lay.st.book.margin : 0.5), K);
    return { lay, trim, bx, sheet: bx.sheet };
  }
  function pageCountForPreview() {
    const lay = layout(), f = M.st.flip; let n = lay ? L().eligible(lay.seq, f.applyTo).length : 0;
    if (M.whole || !n) n = Math.max(f.frames.length * 2, 2); return n;
  }
  function renderPreview(rebuild) {
    const box = $("#cnStage"), f = M.st.flip, fr = f.frames;
    if (!fr.length) { box.innerHTML = `<div class="cn-empty">Add frames to see the animation.</div>`; $("#cnCaption").textContent = ""; $("#cnPlay").disabled = $("#cnScrub").disabled = true; return; }
    $("#cnPlay").disabled = $("#cnScrub").disabled = false;
    const g = previewGeom(), total = pageCountForPreview(), scale = 330 / g.sheet.h;
    $("#cnScrub").max = Math.max(0, total - 1); if (M.k >= total) M.k = 0; $("#cnScrub").value = M.k;
    const fi = L().frameIndex(M.k, fr.length, f.overflow, f.start);
    if (rebuild || !M.pv) {
      box.innerHTML = ""; const sh = document.createElement("div"); sh.className = "cn-sheet"; sh.style.width = g.sheet.w * scale + "px"; sh.style.height = g.sheet.h * scale + "px";
      const add = (cls, r) => { const d = document.createElement("div"); d.className = "cn-g " + cls; d.style.cssText = `left:${r.x * scale}px;top:${r.y * scale}px;width:${r.w * scale}px;height:${r.h * scale}px`; sh.appendChild(d); return d; };
      const lay = g.lay, art = lay && M.project.data.svgpages.pages.find(p => p.kind === "svg");
      if (art) { const m = C().measure(art.svg); if (m) { const pl = C().place(m, art, g.bx), im = document.createElement("img"); im.src = urlFor(art.svg); im.className = "cn-art"; im.style.cssText = `left:${(pl.cx - pl.w / 2) * scale}px;top:${(pl.cy - pl.h / 2) * scale}px;width:${pl.w * scale}px;height:${pl.h * scale}px;transform:rotate(${pl.rot}deg)`; sh.appendChild(im); } }
      add("cn-trim", g.bx.trim); add("cn-safe", g.bx.safe);
      const em = Math.max(0.25, +f.edge || 0.5), size = Math.max(0.2, Math.min(+f.size || 0.8, Math.min(g.bx.trim.w, g.bx.trim.h) / 3));
      const slot = add("cn-slot", { x: g.bx.trim.x + g.bx.trim.w - em - size, y: g.bx.trim.y + g.bx.trim.h - em - size, w: size, h: size });
      const im = document.createElement("img"); im.className = "cn-frame"; im.id = "cnFrameImg"; im.alt = ""; slot.appendChild(im);
      const lab = document.createElement("div"); lab.className = "cn-numlab"; lab.id = "cnNumLab"; sh.appendChild(lab);
      box.appendChild(sh); M.pv = { scale, g };
    }
    const im = $("#cnFrameImg"); if (im) { im.style.visibility = fi >= 0 ? "visible" : "hidden"; if (fi >= 0) im.src = urlFor(fr[fi].svg); }
    const nl = $("#cnNumLab"); if (nl) { const n = M.st.numbers; nl.textContent = n.on ? String(n.count === "art" ? M.k + 1 : 3 + M.k * 2) : ""; const g2 = M.pv.g, sc = M.pv.scale; nl.style.cssText = `font-size:${n.size * sc / 72}px;` + (n.centre ? `left:${(g2.bx.safe.x + g2.bx.safe.w / 2) * sc}px;top:${(g2.bx.trim.y + g2.bx.trim.h - 0.32) * sc - n.size * sc / 72 * 0.82}px;transform:translateX(-50%)` : `left:${(g2.bx.safe.x + g2.bx.safe.w) * sc}px;top:${(g2.bx.trim.y + 0.42) * sc - n.size * sc / 72 * 0.82}px;transform:translateX(-100%)`); }
    $("#cnCaption").textContent = `Page ${M.k + 1} of ${total} · ` + (fi >= 0 ? `frame ${fi + 1} of ${fr.length}` : "no frame (frames ran out)");
    M.root.querySelectorAll(".cn-fr").forEach((d, i) => d.classList.toggle("on", i === fi));
  }
  function play() {
    stop(); M.playing = true; $("#cnPlay").textContent = "⏸ Pause";
    M.timer = setInterval(() => { const total = pageCountForPreview(); M.k = (M.k + 1) % total; renderPreview(false); }, Math.max(30, 1000 / Math.max(1, M.st.flip.fps)));
  }
  function stop() { clearInterval(M.timer); M.timer = 0; M.playing = false; const b = $("#cnPlay"); if (b) b.textContent = "▶ Play"; }

  /* ---------- mount ---------- */
  function mount(container, project, api) {
    const st = ensure(project);
    M = { project, api, st, root: null, k: 0, cf: -1, playing: false, timer: 0, pv: null, sets: [], whole: false };
    container.innerHTML = `
    <div class="view cn">
      <div class="cn-hero"><h3>🔢 Page corners <small>numbers and flip-book animation, across the whole book</small></h3>
        <p>Tick a box and it is added to every page in one go, inside the KDP safe margins. They show on your Artboards pages and print in the PDF (flip-book frames stay vector).</p></div>
      <div id="cnSummary" class="cn-summary"></div>
      <div class="cn-cols">
        <div class="cn-left">
          <section class="cn-card" id="cnNumBox">
            <label class="cn-title"><input type="checkbox" id="cnNumOn"> Page numbers</label>
            <label class="cn-chk"><input type="checkbox" id="cnArtOnly"> Number every other page — artwork pages only, skip the blank backs</label>
            <label class="cn-chk"><input type="checkbox" id="cnCentre"> Put the numbers at the bottom centre <small>(untick for the top outer corner)</small></label>
            <label class="cn-row"><span>Count</span><select id="cnCount"><option value="book">Book page numbers (3, 5, 7…)</option><option value="art">Artwork count (1, 2, 3…)</option></select></label>
            <label class="cn-row"><span>Size</span><input type="number" id="cnNumSize" min="6" max="18" step="1"><em>pt</em></label>
          </section>
          <section class="cn-card" id="cnFlipBox">
            <label class="cn-title"><input type="checkbox" id="cnFlipOn"> Flip-book corner</label>
            <p class="cn-hint">A small drawing in the outer bottom corner that changes slightly page by page. Frame 1 goes on the first page, frame 2 on the next, and so on, so it plays when you flip the book.</p>
            <div class="cn-btns">
              <label class="btn cn-primary">＋ Add frames (SVGs)<input type="file" id="cnFiles" accept=".svg,image/svg+xml" multiple hidden></label>
              <label class="btn">📁 Add a folder<input type="file" id="cnFolder" webkitdirectory directory multiple hidden></label>
              <button type="button" id="cnDemo">✨ Use the demo (bouncing heart)</button>
              <button type="button" id="cnClear">Clear frames</button>
            </div>
            <div class="cn-info" id="cnFrameInfo"></div>
            <div id="cnFrames" class="cn-frames"></div>
            <div class="cn-sets">
              <select id="cnSets"></select><button type="button" id="cnUse">Use this set</button><button type="button" id="cnDelSet" class="cn-danger">Delete</button>
              <button type="button" id="cnSaveSet" title="Keep these frames in this browser so you can use them in every book">💾 Save this set…</button>
              <button type="button" id="cnDlSet">Download set file</button>
              <label class="btn">Open set file<input type="file" id="cnOpenSet" accept=".json,application/json" hidden></label>
            </div>
            <label class="cn-row"><span>Pages that get a frame</span><select id="cnApply"><option value="art">Artwork pages only</option><option value="all">Every page (blank backs too)</option></select></label>
            <label class="cn-row"><span>When frames run out</span><select id="cnOver"><option value="loop">Loop (start again)</option><option value="pingpong">Ping-pong (forwards, then backwards)</option><option value="hold">Hold the last frame</option><option value="stop">Stop (no more frames)</option></select></label>
            <label class="cn-row"><span>Start at frame</span><input type="number" id="cnStart" min="1" max="999" step="1"></label>
            <label class="cn-row"><span>Frame size</span><input type="number" id="cnSize" min="0.3" max="3" step="0.05"><em>in</em></label>
            <label class="cn-row"><span>Distance from the edge</span><input type="number" id="cnEdge" min="0.25" max="2" step="0.05"><em>in <small>(least 0.25, KDP’s minimum)</small></em></label>
            <p class="cn-hint">The frame sits in the outer bottom corner: bottom right on right-hand pages, bottom left on left-hand pages. “Artwork pages only” puts it on the right-hand pages you see when you flip.</p>
          </section>
        </div>
        <aside class="cn-right">
          <div class="cn-card"><div class="cn-ptitle">Preview</div>
            <div id="cnStage" class="cn-stagebox"></div><div id="cnCaption" class="cn-caption"></div>
            <div class="cn-btns"><button type="button" id="cnPlay" class="cn-primary">▶ Play</button><input type="range" id="cnScrub" min="0" max="0" value="0" class="cn-scrub"></div>
            <label class="cn-row"><span>Speed</span><input type="range" id="cnFps" min="2" max="30" step="1"><output id="cnFpsO"></output></label>
            <label class="cn-chk"><input type="checkbox" id="cnWhole"> Play the whole frame set (not just your book’s pages)</label>
          </div>
        </aside>
      </div>
    </div>`;
    M.root = container.querySelector(".cn");
    const r = M.root;
    const num = (id, key, obj, min, max) => r.querySelector("#" + id).addEventListener("input", e => { let v = Number(e.target.value); if (!isFinite(v)) return; v = Math.max(min, Math.min(max, v)); obj()[key] = v; if (id === "cnFps") { $("#cnFpsO").textContent = v + " per second"; if (M.playing) play(); } changed(); });
    const chk = (id, key, obj) => r.querySelector("#" + id).addEventListener("change", e => { obj()[key] = e.target.checked; syncControls(); changed(); });
    const sel = (id, key, obj) => r.querySelector("#" + id).addEventListener("change", e => { obj()[key] = e.target.value; changed(); });
    const N = () => M.st.numbers, F = () => M.st.flip;
    chk("cnNumOn", "on", N); chk("cnArtOnly", "artOnly", N); chk("cnCentre", "centre", N); sel("cnCount", "count", N); num("cnNumSize", "size", N, 6, 18);
    chk("cnFlipOn", "on", F); sel("cnApply", "applyTo", F); sel("cnOver", "overflow", F); num("cnStart", "start", F, 1, 999); num("cnSize", "size", F, 0.3, 3); num("cnEdge", "edge", F, 0.25, 2); num("cnFps", "fps", F, 2, 30);
    r.querySelector("#cnWhole").addEventListener("change", e => { M.whole = e.target.checked; M.k = 0; renderPreview(true); });
    r.querySelector("#cnFiles").addEventListener("change", e => { const f = Array.from(e.target.files); e.target.value = ""; addFrames(f); });
    r.querySelector("#cnFolder").addEventListener("change", e => { const f = Array.from(e.target.files); e.target.value = ""; addFrames(f); });
    r.querySelector("#cnDemo").onclick = () => useFrames(L().demoFrames(24), "Bouncing heart (demo)");
    r.querySelector("#cnClear").onclick = () => { M.st.flip.frames = []; M.st.flip.setName = ""; stop(); renderAll(); changed(); };
    r.querySelector("#cnFrames").addEventListener("click", e => { const b = e.target.closest("[data-rm]"); if (b) { M.st.flip.frames.splice(+b.dataset.rm, 1); M.st.flip.setName = ""; renderAll(); changed(); } });
    r.querySelector("#cnPlay").onclick = () => { if (M.playing) stop(); else play(); };
    r.querySelector("#cnScrub").addEventListener("input", e => { M.k = Number(e.target.value); renderPreview(false); });
    const setsSel = r.querySelector("#cnSets");
    setsSel.addEventListener("change", () => { const on = !!setsSel.value; r.querySelector("#cnUse").disabled = r.querySelector("#cnDelSet").disabled = !on; });
    r.querySelector("#cnUse").onclick = () => { const s = M.sets.find(x => x.id === setsSel.value); if (s) { useFrames(s.frames, s.name); M.api.toast("Using the set “" + s.name + "”."); } };
    r.querySelector("#cnDelSet").onclick = async () => { const s = M.sets.find(x => x.id === setsSel.value); if (s && confirm("Delete the saved set “" + s.name + "”? Books that already use it keep their copy.")) { await CBB.CornersStore.remove(s.id); renderSets(); } };
    r.querySelector("#cnSaveSet").onclick = async () => {
      if (!M.st.flip.frames.length) { M.api.toast("Add some frames first."); return; }
      const name = prompt("Name this frame set:", M.st.flip.setName || "My flip-book frames"); if (!name) return;
      const ex = M.sets.find(x => x.name === name); await CBB.CornersStore.save({ id: ex ? ex.id : uid(), name, frames: M.st.flip.frames.map(f => ({ name: f.name, svg: f.svg })), savedAt: Date.now() });
      M.st.flip.setName = name; M.api.changed(); renderFrames(); renderSets(); M.api.toast("Saved “" + name + "”. It will be here in every book.");
    };
    r.querySelector("#cnDlSet").onclick = () => { if (!M.st.flip.frames.length) return; M.api.download(new Blob([JSON.stringify({ app: "cosy-book-builder", kind: "flipbook-frames", name: M.st.flip.setName || "frames", frames: M.st.flip.frames })], { type: "application/json" }), (M.st.flip.setName || "flipbook-frames").toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".frames.json"); };
    r.querySelector("#cnOpenSet").addEventListener("change", async e => { const f = e.target.files[0]; e.target.value = ""; if (!f) return; try { const d = JSON.parse(await f.text()); if (!d || !Array.isArray(d.frames) || !d.frames.length) throw new Error("no frames in that file"); useFrames(d.frames.map(x => ({ name: String(x.name || "frame.svg"), svg: cleanFrame(String(x.svg)) })), d.name || ""); M.api.toast("Opened " + f.name); } catch (err) { M.api.toast("Could not open that file: " + err.message); } });
    // dropping files / folders onto the page
    const zone = r.querySelector(".cn-left");
    zone.addEventListener("dragover", e => { if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes("Files")) { e.preventDefault(); zone.classList.add("drop"); } });
    zone.addEventListener("dragleave", e => { if (e.target === zone) zone.classList.remove("drop"); });
    zone.addEventListener("drop", async e => { if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes("Files")) return; e.preventDefault(); zone.classList.remove("drop"); const files = [], entries = Array.from(e.dataTransfer.items || []).map(it => it.webkitGetAsEntry && it.webkitGetAsEntry()).filter(Boolean); if (entries.length) for (const en of entries) await walk(en, files); else files.push(...e.dataTransfer.files); addFrames(files); });
    renderAll();
    window.__corners = { get state() { return M && M.st; }, get ui() { return M; } };
  }
  function unmount() { if (M) { clearInterval(M.timer); } urls.forEach(u => URL.revokeObjectURL(u)); urls.clear(); M = null; }
  CBB.CornersUI = { mount, unmount };
})();
