/* Cover Designer UI: panels, properties, layers, checks, exports. */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  const D300 = 300;
  const px = v => v * D300;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const toHex = v => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v)) ? v : (typeof v === "string" && /^#[0-9a-f]{3}$/i.test(v) ? "#" + v.slice(1).split("").map(c => c + c).join("") : "#000000");

  const TEMPLATE = `
  <div class="view cvr cvd-root">
    <div class="cvd-bar">
      <div class="cvd-grp">
        <button type="button" data-act="undo" title="Undo (Ctrl/Cmd+Z)" id="cvdUndo">↶ Undo</button>
        <button type="button" data-act="redo" title="Redo (Ctrl/Cmd+Shift+Z)" id="cvdRedo">↷ Redo</button>
      </div>
      <div class="cvd-grp">
        <button type="button" data-act="newCover" title="Start a blank cover">New</button>
        <button type="button" data-act="saveProject" title="Save this cover as a file (Ctrl/Cmd+S)">💾 Save</button>
        <label class="btn" title="Open a saved cover file">📂 Open<input type="file" id="cvdOpen" accept=".json,application/json" hidden></label>
      </div>
      <div class="cvd-grp">
        <button type="button" data-act="zoomOut" aria-label="Zoom out">−</button>
        <span id="cvdZoom" class="cvd-zoom">25%</span>
        <button type="button" data-act="zoomIn" aria-label="Zoom in">+</button>
        <button type="button" data-act="fit">Fit</button>
        <button type="button" data-act="zoom100" title="Actual pixels">100%</button>
      </div>
      <div class="grow"></div>
      <span id="cvdSaved" class="mute cvd-saved">Not saved yet</span>
      <div class="cvd-grp cvd-exp">
        <button type="button" class="primary" data-act="exportPdf" title="Full wrap at exact KDP size, ready to upload">⬇ KDP PDF</button>
        <button type="button" class="primary" data-act="exportPng" title="Full wrap, 300 DPI">⬇ PNG</button>
        <select id="cvdFrontMode" title="Front cover only"><option value="ebook">Front JPG · Kindle 1600×2560</option><option value="print">Front JPG · print size</option></select>
        <button type="button" class="primary" data-act="exportJpg">⬇ JPG</button>
      </div>
    </div>
    <div class="cvd-body">
      <aside class="cvd-left" id="cvdLeft">
        <details open><summary>📐 Book setup</summary><div class="cvd-sec"><div id="cvdSetup"></div><p class="cvd-readout" id="cvdReadout"></p>
          <div class="btn-row"><button type="button" class="tiny" data-act="openCalc">🧮 Open Cover Calculator</button></div></div></details>
        <details open><summary>🧭 Guides</summary><div class="cvd-sec cvd-checks" id="cvdGuideBox"></div></details>
        <details open><summary>🖼 Images</summary><div class="cvd-sec">
          <div class="cvd-seg2" id="cvdTarget"><button type="button" data-v="front" class="on">Front</button><button type="button" data-v="back">Back</button><button type="button" data-v="wrap">Full wrap</button><button type="button" data-v="free">Free</button></div>
          <div class="cvd-seg2" id="cvdMode"><button type="button" data-v="fill" class="on">Fill (crop)</button><button type="button" data-v="fit">Fit (whole image)</button></div>
          <label class="btn primary cvd-wide">📥 Import image (Midjourney…)<input type="file" id="cvdImg" accept="image/*" multiple hidden></label>
          <p class="hint">You can also drop an image onto the cover. PNG, JPG and WEBP work. 2048 px images are fine for a front cover; a full wrap needs much more.</p>
        </div></details>
        <details open><summary>🔤 Text</summary><div class="cvd-sec cvd-btns">
          <button type="button" data-act="addText" data-k="title">Title</button><button type="button" data-act="addText" data-k="subtitle">Subtitle</button>
          <button type="button" data-act="addText" data-k="author">Author</button><button type="button" data-act="addText" data-k="tagline">Tagline</button>
          <button type="button" data-act="addText" data-k="body">Text box</button><button type="button" data-act="addCurved">Curved text</button>
        </div></details>
        <details><summary>🧸 Spine, back &amp; barcode</summary><div class="cvd-sec">
          <div class="cvd-btns">
            <button type="button" data-act="addSpine">Spine text</button><button type="button" data-act="addSpineBand">Spine colour</button>
            <button type="button" data-act="addBlurb">Back blurb</button><button type="button" data-act="addQuote">Review quote</button>
            <button type="button" data-act="addBarcodeBox">Barcode box</button>
          </div>
          <label class="cvd-field"><span class="cvr-lbl">ISBN (optional)</span>
            <span class="cvr-pair"><input type="text" id="cvdIsbn" placeholder="978-1-23456-789-7" inputmode="numeric"><button type="button" data-act="addIsbn" class="tiny">Add barcode</button></span></label>
          <p class="hint" id="cvdIsbnMsg">Only if you bought your own ISBN. Otherwise leave the barcode area clear and KDP adds one.</p>
        </div></details>
        <details><summary>🎨 Background</summary><div class="cvd-sec" id="cvdBgSec"></div></details>
        <details><summary>⭐ Shapes &amp; stickers</summary><div class="cvd-sec"><div class="cvd-shapes" id="cvdShapes"></div></div></details>
        <details><summary>✨ Try it</summary><div class="cvd-sec cvd-btns"><button type="button" data-act="sample" class="primary">Load a sample cover</button>
          <p class="hint">Builds a little demo cover with a generated placeholder picture so you can see the guides and checks.</p></div></details>
      </aside>
      <main class="cvd-stage">
        <div class="cvd-scroll" id="cvdScroll"><div class="cvd-wrap" id="cvdWrap"><canvas id="cvdCanvas"></canvas><canvas id="cvdGuides" class="cvd-guides"></canvas></div></div>
        <div class="cvd-status" id="cvdStatus"></div>
      </main>
      <aside class="cvd-right">
        <details open><summary>✅ Checks <span class="cvd-badge" id="cvdBadge"></span></summary><div class="cvd-sec" id="cvdChecks"></div></details>
        <details open><summary>🎛 Properties</summary><div class="cvd-sec" id="cvdProps"></div></details>
        <details open><summary>🗂 Layers</summary><div class="cvd-sec"><div id="cvdLayers" class="cvd-layers"></div></div></details>
      </aside>
    </div>
  </div>`;

  function mount(container, project, api) {
    const KK = CBB.CoverKDP, S = CBB.CoverSetup, AS = CBB.CoverAssets;
    container.innerHTML = TEMPLATE;
    const $ = s => container.querySelector(s);
    const els = { root: $(".cvd-root"), canvas: $("#cvdCanvas"), guides: $("#cvdGuides"), scroll: $("#cvdScroll") };
    AS.loadFonts();
    const D = CBB.CoverDesigner.create(container, project, api, els);
    CBB.__coverDesigner = D;
    const canvas = D.canvas;
    const toast = m => api.toast(m);
    const md = api.moduleData("cover-designer");

    /* ---------- setup form ---------- */
    const formState = Object.assign({}, D.setup);
    let formTimer = null;
    const form = S.build($("#cvdSetup"), formState, st => {
      clearTimeout(formTimer);
      formTimer = setTimeout(() => D.applySetup(st), 260);
    }, { interiorBtn: (st, emit) => {
      try { const pages = api.Builder.pageCount(project.sections); if (pages) st.pages = pages; const t = KK.trimById(project.trimId); if (t && !(st.binding === "hardcover" && !KK.HC_TRIMS.includes(t.id))) st.trimId = t.id; st.paper = project.paper === "cream" ? "bw-cream" : (KK.paperById(st.paper).color ? st.paper : "bw-white"); } catch (e) { /* ignore */ }
      emit(); toast("Used your Interior page count and trim.");
    } });
    function readout() {
      const sp = D.spec, u = D.setup.units;
      $("#cvdReadout").innerHTML = `<b>${KK.fmt(sp.W, u)} × ${KK.fmt(sp.H, u)}</b> full ${sp.binding === "hardcover" ? "wrap" : "cover with bleed"}<br>Spine <b>${KK.fmt(sp.spine, u)}</b> · ${sp.px.W} × ${sp.px.H} px at 300 DPI`;
    }
    D.on("setup", () => { Object.assign(formState, D.setup); form.refresh(); readout(); runChecks(); });
    readout();

    /* ---------- guides toggles ---------- */
    const GL = [["bleed", "Bleed / wrap"], ["trim", "Trim lines"], ["safe", "Safe zone"], ["spine", "Spine & folds"], ["hinge", "Hinge (hardcover)"], ["barcode", "Barcode area"]];
    $("#cvdGuideBox").innerHTML = GL.map(([k, l]) => `<label><input type="checkbox" data-g="${k}" checked> ${l}</label>`).join("") + `<label><input type="checkbox" id="cvdSnap" checked> Snap to guides</label>`;
    $("#cvdGuideBox").addEventListener("change", e => {
      if (e.target.dataset.g) { D.guides[e.target.dataset.g] = e.target.checked; D.drawGuides(); }
      if (e.target.id === "cvdSnap") D.snap = e.target.checked;
    });

    /* ---------- image target/mode ---------- */
    function seg(sel, key) {
      $(sel).addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; D[key] = b.dataset.v; $(sel).querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); });
    }
    seg("#cvdTarget", "imgTarget"); seg("#cvdMode", "imgMode");
    $("#cvdImg").addEventListener("change", async e => {
      for (const file of e.target.files) { try { await D.addImageFile(file); } catch (err) { toast(err.message); } }
      e.target.value = "";
    });
    const stage = $(".cvd-stage");
    ["dragenter", "dragover"].forEach(ev => stage.addEventListener(ev, e => { e.preventDefault(); stage.classList.add("drop"); }));
    ["dragleave", "drop"].forEach(ev => stage.addEventListener(ev, e => { e.preventDefault(); stage.classList.remove("drop"); }));
    stage.addEventListener("drop", async e => {
      const files = [...(e.dataTransfer.files || [])].filter(f2 => /^image\//.test(f2.type));
      if (!files.length) { toast("Drop an image file (PNG, JPG or WEBP)."); return; }
      for (const f2 of files) { try { await D.addImageFile(f2); } catch (err) { toast(err.message); } }
    });

    /* ---------- background section ---------- */
    const bgState = { c1: "#BDEEEA", c2: "#2C2A7A", angle: 90, pat: "dots", pc1: "#BDEEEA", pc2: "#6FD6D2" };
    $("#cvdBgSec").innerHTML = `
      <div class="cvd-sw" id="cvdBgSw"></div>
      <div class="cvd-line"><span>Gradient</span><input type="color" id="bgC1" value="${bgState.c1}"><input type="color" id="bgC2" value="${bgState.c2}">
        <select id="bgAng"><option value="90">top → bottom</option><option value="0">left → right</option><option value="45">diagonal</option><option value="135">diagonal ↗</option></select>
        <button type="button" class="tiny" data-act="bgGrad">Apply</button></div>
      <div class="cvd-line"><span>Pattern</span><input type="color" id="bgP1" value="${bgState.pc1}"><input type="color" id="bgP2" value="${bgState.pc2}"></div>
      <div class="cvd-patterns" id="cvdPat"></div>`;
    $("#cvdBgSw").innerHTML = AS.PALETTE.map(([n, c]) => `<button type="button" class="swatch" title="${n}" data-bg="${c}" style="background:${c}"></button>`).join("");
    $("#cvdPat").innerHTML = AS.PATTERNS.map(p => `<button type="button" data-pat="${p.id}" title="${p.label}"><canvas width="48" height="48" data-pc="${p.id}"></canvas></button>`).join("");
    function paintPatPreviews() { container.querySelectorAll("[data-pc]").forEach(c => { c.getContext("2d").drawImage(AS.patternTile(c.dataset.pc, $("#bgP1").value, $("#bgP2").value, 120), 0, 0, 48, 48); }); }
    paintPatPreviews();
    $("#cvdBgSec").addEventListener("input", e => { if (e.target.id === "bgP1" || e.target.id === "bgP2") paintPatPreviews(); });
    $("#cvdBgSec").addEventListener("click", e => {
      const sw = e.target.closest("[data-bg]"); if (sw) { D.setBackground("solid", { c1: sw.dataset.bg }); return; }
      const pt = e.target.closest("[data-pat]"); if (pt) { D.setBackground("pattern", { id: pt.dataset.pat, c1: $("#bgP1").value, c2: $("#bgP2").value, size: 240 }); return; }
      if (e.target.dataset.act === "bgGrad") D.setBackground("gradient", { c1: $("#bgC1").value, c2: $("#bgC2").value, angle: +$("#bgAng").value });
    });

    /* ---------- shapes grid ---------- */
    $("#cvdShapes").innerHTML = AS.SHAPES.map(s => {
      const inner = s.d ? `<path d="${s.d}" fill="currentColor"/>` : s.kind === "circle" ? `<circle cx="50" cy="50" r="40" fill="currentColor"/>` : s.kind === "ellipse" ? `<ellipse cx="50" cy="50" rx="46" ry="30" fill="currentColor"/>` : s.kind === "triangle" ? `<path d="M50 8L94 88H6Z" fill="currentColor"/>` : s.kind === "line" ? `<rect x="6" y="44" width="88" height="12" rx="6" fill="currentColor"/>` : s.kind === "pill" ? `<rect x="4" y="32" width="92" height="36" rx="18" fill="currentColor"/>` : s.kind === "rounded" ? `<rect x="8" y="16" width="84" height="68" rx="18" fill="currentColor"/>` : `<rect x="12" y="12" width="76" height="76" fill="currentColor"/>`;
      return `<button type="button" data-shape="${s.id}" title="${s.label}"><svg viewBox="0 0 100 100" aria-hidden="true">${inner}</svg><small>${s.label}</small></button>`;
    }).join("");
    $("#cvdShapes").addEventListener("click", e => { const b = e.target.closest("[data-shape]"); if (b) D.addShape(b.dataset.shape); });

    /* ---------- palette / colour control ---------- */
    function colorCtl(label, get, onInput, opts = {}) {
      const wrap = document.createElement("div"); wrap.className = "cvd-f";
      const v = get();
      wrap.innerHTML = `<label>${label}</label><div class="cvd-colour"><input type="color" value="${toHex(v)}">${opts.none ? `<button type="button" class="tiny" data-none title="No ${label.toLowerCase()}">none</button>` : ""}<div class="cvd-sw mini">${AS.PALETTE.map(([n, c]) => `<button type="button" class="swatch" title="${n}" data-c="${c}" style="background:${c}"></button>`).join("")}</div></div>`;
      const inp = wrap.querySelector("input");
      inp.addEventListener("input", () => onInput(inp.value, false));
      inp.addEventListener("change", () => onInput(inp.value, true));
      wrap.querySelectorAll("[data-c]").forEach(b => b.addEventListener("click", () => { inp.value = b.dataset.c; onInput(b.dataset.c, true); }));
      const none = wrap.querySelector("[data-none]"); if (none) none.addEventListener("click", () => onInput(null, true));
      return wrap;
    }
    function numCtl(label, val, o, onSet) {
      const wrap = document.createElement("div"); wrap.className = "cvd-f";
      const range = o.range;
      wrap.innerHTML = `<label>${label}</label><div class="cvd-numrow">${range ? `<input type="range" min="${o.min}" max="${o.max}" step="${o.step || 1}" value="${val}">` : ""}<input type="number" ${o.min != null ? `min="${o.min}"` : ""} ${o.max != null ? `max="${o.max}"` : ""} step="${o.step || 1}" value="${Math.round(val * 100) / 100}"></div>`;
      const [a, b] = wrap.querySelectorAll("input");
      const num = b || a;
      const apply = (v, commit) => { if (!isFinite(v)) return; onSet(v, commit); };
      if (b) { a.addEventListener("input", () => { b.value = a.value; apply(+a.value, false); }); a.addEventListener("change", () => apply(+a.value, true)); b.addEventListener("input", () => { a.value = b.value; apply(+b.value, false); }); b.addEventListener("change", () => apply(+b.value, true)); }
      else { num.addEventListener("input", () => apply(+num.value, false)); num.addEventListener("change", () => apply(+num.value, true)); }
      return wrap;
    }
    const finish = (o, commit) => { o.dirty = true; o.setCoords(); canvas.requestRenderAll(); if (commit) { D.commit(true); } else D.commit(); };

    /* ---------- font picker ---------- */
    function fontCtl(o) {
      const wrap = document.createElement("div"); wrap.className = "cvd-f";
      wrap.innerHTML = `<label>Font</label><div class="cvd-font"><button type="button" class="cvd-fontbtn" style="font-family:'${esc(o.fontFamily)}'">${esc(o.fontFamily)} ▾</button><div class="cvd-fontlist" hidden></div></div>`;
      const btn = wrap.querySelector("button"), list = wrap.querySelector(".cvd-fontlist");
      list.innerHTML = AS.FONTS.map(f2 => `<button type="button" data-f="${esc(f2.family)}" style="font-family:'${esc(f2.family)}'">${esc(f2.family)}</button>`).join("");
      btn.addEventListener("click", () => { list.hidden = !list.hidden; });
      list.addEventListener("click", async e => {
        const b = e.target.closest("[data-f]"); if (!b) return;
        list.hidden = true;
        const fam = b.dataset.f, def = AS.FONTS.find(x => x.family === fam);
        if (o.fontWeight === "bold" || o.fontWeight === 700 || o.fontWeight === "700") { if (!def.bold) o.set("fontWeight", "400"); }
        await AS.ensureFont(fam, o.fontWeight, o.fontStyle);
        window.fabric.util.clearFabricFontCache(fam);
        o.set("fontFamily", fam); if (o.initDimensions) o.initDimensions(); finish(o, true); renderProps();
      });
      return wrap;
    }

    /* ---------- properties ---------- */
    const props = $("#cvdProps");
    function row(...kids) { const d = document.createElement("div"); d.className = "cvd-line"; kids.forEach(k => d.appendChild(k)); return d; }
    function btn(txt, fn, cls, title) { const b = document.createElement("button"); b.type = "button"; b.className = "tiny " + (cls || ""); b.innerHTML = txt; if (title) b.title = title; b.addEventListener("click", fn); return b; }
    function renderProps() {
      props.innerHTML = "";
      const o = canvas.getActiveObject();
      if (!o) { props.innerHTML = `<p class="hint">Click something on the cover (or in Layers) to edit it. Double-click text to type on the cover.</p>`; return; }
      if (o.type === "activeSelection") {
        props.appendChild(row(btn("Group", () => D.group()), btn("Delete", () => D.deleteSelected(), "danger")));
        props.appendChild(Object.assign(document.createElement("p"), { className: "hint", textContent: o.size() + " items selected. Drag to move them together." }));
        return;
      }
      o.data = o.data || {};
      const nameBox = document.createElement("div"); nameBox.className = "cvd-f";
      nameBox.innerHTML = `<label>Name</label><input type="text" value="${esc(o.data.name || o.type)}" maxlength="60">`;
      nameBox.querySelector("input").addEventListener("change", e => { o.data.name = e.target.value || o.type; D.commit(true); D.emit("layers"); });
      props.appendChild(nameBox);
      props.appendChild(row(btn("⧉ Duplicate", () => D.duplicate()), btn(o.data.locked ? "🔓 Unlock" : "🔒 Lock", () => D.toggleLock(o)), btn(o.visible ? "🙈 Hide" : "👁 Show", () => D.toggleVisible(o)), btn("🗑 Delete", () => D.removeObj(o), "danger")));
      props.appendChild(row(btn("⤒ Front", () => D.reorder(o, "front")), btn("↑", () => D.reorder(o, "up")), btn("↓", () => D.reorder(o, "down")), btn("⤓ Back", () => D.reorder(o, "back"))));
      const text = D.isText(o);
      /* text */
      if (text) {
        const ta = document.createElement("div"); ta.className = "cvd-f"; ta.innerHTML = `<label>Text</label><textarea rows="2">${esc(o.text)}</textarea>`;
        ta.querySelector("textarea").addEventListener("input", e => { o.set("text", o.type === "curvedText" ? e.target.value.replace(/\n/g, " ") : e.target.value); if (o.initDimensions) o.initDimensions(); finish(o, false); });
        ta.querySelector("textarea").addEventListener("change", () => { D.commit(true); D.emit("layers"); });
        props.appendChild(ta);
        props.appendChild(fontCtl(o));
        const pt = Math.round(o.fontSize * 72 / D300 * 10) / 10;
        props.appendChild(numCtl("Size (pt)", pt, { min: 4, max: 400, step: 0.5, range: true }, (v, c) => { o.set("fontSize", v * D300 / 72); if (o.initDimensions) o.initDimensions(); finish(o, c); }));
        const styleRow = row();
        const bold = o.fontWeight === "bold" || +o.fontWeight >= 600;
        styleRow.appendChild(btn("<b>B</b>", () => { const def = AS.FONTS.find(x => x.family === o.fontFamily); const nb = !(o.fontWeight === "bold" || +o.fontWeight >= 600); if (nb && def && !def.bold) { toast(o.fontFamily + " has no bold. Pick another font for bold text."); return; } o.set("fontWeight", nb ? "700" : "400"); AS.ensureFont(o.fontFamily, o.fontWeight, o.fontStyle).then(() => { if (o.initDimensions) o.initDimensions(); finish(o, true); renderProps(); }); }, bold ? "on" : ""));
        styleRow.appendChild(btn("<i>I</i>", () => { o.set("fontStyle", o.fontStyle === "italic" ? "normal" : "italic"); if (o.initDimensions) o.initDimensions(); finish(o, true); renderProps(); }, o.fontStyle === "italic" ? "on" : ""));
        if (o.type !== "curvedText") {
          styleRow.appendChild(btn("<u>U</u>", () => { o.set("underline", !o.underline); finish(o, true); renderProps(); }, o.underline ? "on" : ""));
          ["left", "center", "right"].forEach((a, i) => styleRow.appendChild(btn(["⯇", "≡", "⯈"][i], () => { o.set("textAlign", a); finish(o, true); renderProps(); }, o.textAlign === a ? "on" : "", "Align " + a)));
        }
        props.appendChild(styleRow);
        props.appendChild(colorCtl("Colour", () => o.fill, (v, c) => { o.set("fill", v); finish(o, c); }));
        const curved = o.type === "curvedText";
        props.appendChild(colorCtl("Outline", () => (curved ? o.outlineColor : o.stroke) || "#ffffff", (v, c) => { if (curved) o.set("outlineColor", v || "#ffffff"); else { o.set("stroke", v); o.set("paintFirst", "stroke"); o.set("strokeLineJoin", "round"); } finish(o, c); }, { none: !curved }));
        props.appendChild(numCtl("Outline width", curved ? o.outlineWidth : (o.strokeWidth || 0), { min: 0, max: 80, step: 1, range: true }, (v, c) => { if (curved) o.set("outlineWidth", v); else { o.set("strokeWidth", v); if (v > 0 && !o.stroke) o.set("stroke", "#2C2A7A"); o.set("paintFirst", "stroke"); o.set("strokeLineJoin", "round"); } finish(o, c); }));
        props.appendChild(numCtl("Letter spacing", curved ? o.charSpacing : o.charSpacing || 0, { min: curved ? -20 : -200, max: curved ? 200 : 1000, step: curved ? 1 : 10, range: true }, (v, c) => { o.set("charSpacing", v); if (o.initDimensions) o.initDimensions(); finish(o, c); }));
        if (o.type === "textbox") props.appendChild(numCtl("Line height", o.lineHeight, { min: 0.7, max: 2.5, step: 0.05, range: true }, (v, c) => { o.set("lineHeight", v); finish(o, c); }));
        if (curved) props.appendChild(numCtl("Curve (degrees)", o.arc, { min: -360, max: 360, step: 5, range: true }, (v, c) => { o.set("arc", v); finish(o, c); }));
        else if (o.type === "textbox" || o.type === "i-text") props.appendChild(row(btn("⌒ Curve this text", async () => { const t = await D.toCurved(o); void t; })));
        else void 0;
        if (curved) props.appendChild(row(btn("▭ Back to plain text", () => {
          const c = o.getCenterPoint(); const t = new window.fabric.Textbox(o.text, { width: Math.max(400, o.width), fontFamily: o.fontFamily, fontWeight: o.fontWeight, fontStyle: o.fontStyle, fontSize: o.fontSize, fill: o.fill, textAlign: "center", angle: o.angle });
          if (o.outlineWidth) { t.set({ stroke: o.outlineColor, strokeWidth: o.outlineWidth, paintFirst: "stroke", strokeLineJoin: "round" }); }
          t.set({ originX: "center", originY: "center", left: c.x, top: c.y }); t.data = JSON.parse(JSON.stringify(o.data));
          const i = canvas.getObjects().indexOf(o); canvas.remove(o); canvas.insertAt(t, i, false); canvas.setActiveObject(t); D.commit(true); D.emit("layers"); renderProps();
        })));
        /* shadow */
        const sh = o.shadow;
        const shRow = document.createElement("div"); shRow.className = "cvd-f";
        shRow.innerHTML = `<label><input type="checkbox" ${sh ? "checked" : ""}> Shadow</label>`;
        shRow.querySelector("input").addEventListener("change", e => { o.set("shadow", e.target.checked ? new window.fabric.Shadow({ color: "rgba(26,24,80,0.55)", blur: 12, offsetX: 8, offsetY: 8 }) : null); finish(o, true); renderProps(); });
        props.appendChild(shRow);
        if (sh) {
          props.appendChild(colorCtl("Shadow colour", () => toHex(String(sh.color).startsWith("#") ? sh.color : "#1A1850"), (v, c) => { sh.color = v; o.dirty = true; finish(o, c); }));
          props.appendChild(numCtl("Shadow blur", sh.blur, { min: 0, max: 80, step: 1, range: true }, (v, c) => { sh.blur = v; finish(o, c); }));
          props.appendChild(numCtl("Shadow x", sh.offsetX, { min: -60, max: 60, step: 1 }, (v, c) => { sh.offsetX = v; finish(o, c); }));
          props.appendChild(numCtl("Shadow y", sh.offsetY, { min: -60, max: 60, step: 1 }, (v, c) => { sh.offsetY = v; finish(o, c); }));
        }
      } else if (o.type === "image") {
        const dpi = D.imageDpi(o), isIsbn = o.data.role === "isbn";
        const info = document.createElement("p"); info.className = "cvd-imginfo " + (dpi < 150 ? "bad" : dpi < 299 ? "meh" : "ok");
        info.innerHTML = `${Math.round(o.width)} × ${Math.round(o.height)} px<br><b>${Math.round(dpi)} DPI</b> at print size ${dpi < 299 ? "(KDP wants 300)" : "✓"}`;
        if (!isIsbn) props.appendChild(info);
        if (!isIsbn) {
          const g = document.createElement("div"); g.className = "cvd-f"; g.innerHTML = `<label>Place</label><div class="cvd-btns">${["front", "back", "wrap"].map(t => `<button type="button" class="tiny" data-t="${t}" data-m="fill">Fill ${t === "wrap" ? "wrap" : t}</button>`).join("")}${["front", "back", "wrap"].map(t => `<button type="button" class="tiny" data-t="${t}" data-m="fit">Fit ${t === "wrap" ? "wrap" : t}</button>`).join("")}</div>`;
          g.addEventListener("click", e => { const b = e.target.closest("[data-t]"); if (b) { D.fitImage(o, b.dataset.t, b.dataset.m); renderProps(); } });
          props.appendChild(g);
        }
      } else {
        /* shapes, background */
        const isBg = o.data.role === "bg";
        const gr = o.data.grad, pat = o.data.pattern;
        const kind = gr ? "gradient" : pat ? "pattern" : "solid";
        const kt = document.createElement("div"); kt.className = "cvd-f"; kt.innerHTML = `<label>Fill</label><div class="cvd-seg2">${["solid", "gradient", "pattern"].map(k => `<button type="button" data-k="${k}" class="${kind === k ? "on" : ""}">${k}</button>`).join("")}</div>`;
        kt.addEventListener("click", e => { const b = e.target.closest("[data-k]"); if (!b) return; const k = b.dataset.k, cur = typeof o.fill === "string" ? o.fill : "#6FD6D2"; if (k === "solid") { o.data.grad = null; o.data.pattern = null; o.set("fill", gr ? gr.c1 : (pat ? pat.c2 : cur)); } else if (k === "gradient") D.setGradient(o, cur, "#2C2A7A", 90); else D.setPattern(o, "dots", "#BDEEEA", typeof o.fill === "string" ? o.fill : "#6FD6D2", 240); finish(o, true); renderProps(); });
        props.appendChild(kt);
        if (kind === "solid") props.appendChild(colorCtl("Fill colour", () => o.fill, (v, c) => { o.set("fill", v || "#000000"); finish(o, c); }));
        if (kind === "gradient") {
          props.appendChild(colorCtl("From", () => gr.c1, (v, c) => { gr.c1 = v; D.setGradient(o, gr.c1, gr.c2, gr.angle); finish(o, c); }));
          props.appendChild(colorCtl("To", () => gr.c2, (v, c) => { gr.c2 = v; D.setGradient(o, gr.c1, gr.c2, gr.angle); finish(o, c); }));
          props.appendChild(numCtl("Angle", gr.angle, { min: 0, max: 360, step: 5, range: true }, (v, c) => { gr.angle = v; D.setGradient(o, gr.c1, gr.c2, gr.angle); finish(o, c); }));
        }
        if (kind === "pattern") {
          const pw = document.createElement("div"); pw.className = "cvd-patterns"; pw.innerHTML = AS.PATTERNS.map(p => `<button type="button" data-pat="${p.id}" title="${p.label}" class="${pat.id === p.id ? "on" : ""}"><canvas width="40" height="40"></canvas></button>`).join("");
          pw.querySelectorAll("canvas").forEach((c, i) => c.getContext("2d").drawImage(AS.patternTile(AS.PATTERNS[i].id, pat.c1, pat.c2, 120), 0, 0, 40, 40));
          pw.addEventListener("click", e => { const b = e.target.closest("[data-pat]"); if (b) { D.setPattern(o, b.dataset.pat, pat.c1, pat.c2, pat.size); finish(o, true); renderProps(); } });
          props.appendChild(pw);
          props.appendChild(colorCtl("Colour 1", () => pat.c1, (v, c) => { D.setPattern(o, pat.id, v, pat.c2, pat.size); finish(o, c); }));
          props.appendChild(colorCtl("Colour 2", () => pat.c2, (v, c) => { D.setPattern(o, pat.id, pat.c1, v, pat.size); finish(o, c); }));
          props.appendChild(numCtl("Pattern size", pat.size, { min: 60, max: 800, step: 10, range: true }, (v, c) => { D.setPattern(o, pat.id, pat.c1, pat.c2, v); finish(o, c); }));
        }
        if (!isBg) {
          props.appendChild(colorCtl("Outline", () => o.stroke || "#2C2A7A", (v, c) => { o.set("stroke", v); if (v && !o.strokeWidth) o.set("strokeWidth", 8); finish(o, c); }, { none: true }));
          props.appendChild(numCtl("Outline width", o.strokeWidth || 0, { min: 0, max: 80, step: 1, range: true }, (v, c) => { o.set("strokeWidth", v); if (v > 0 && !o.stroke) o.set("stroke", "#2C2A7A"); finish(o, c); }));
          if (o.type === "rect") props.appendChild(numCtl("Corner radius", o.rx || 0, { min: 0, max: 600, step: 5, range: true }, (v, c) => { o.set({ rx: v, ry: v }); finish(o, c); }));
        }
      }
      if (!(o.data.role === "bg")) {
        props.appendChild(numCtl("Opacity %", Math.round((o.opacity == null ? 1 : o.opacity) * 100), { min: 0, max: 100, step: 1, range: true }, (v, c) => { o.set("opacity", v / 100); finish(o, c); }));
        props.appendChild(numCtl("Rotate °", Math.round(o.angle || 0), { min: -180, max: 360, step: 1, range: true }, (v, c) => { o.rotate(v); finish(o, c); }));
        props.appendChild(row(btn("⇆ Flip left/right", () => { o.set("flipX", !o.flipX); finish(o, true); }), btn("⇅ Flip up/down", () => { o.set("flipY", !o.flipY); finish(o, true); })));
        const al = document.createElement("div"); al.className = "cvd-f";
        al.innerHTML = `<label>Align in</label><div class="cvd-line"><select>${["front", "back", "spine", "file"].map(k => `<option value="${k}">${k === "file" ? "whole cover" : k}</option>`).join("")}</select></div><div class="cvd-btns">${[["left", "⇤"], ["center", "↔"], ["right", "⇥"], ["top", "⤒"], ["vcenter", "↕"], ["bottom", "⤓"]].map(([d, i]) => `<button type="button" class="tiny" data-d="${d}" title="${d}">${i}</button>`).join("")}</div>`;
        al.addEventListener("click", e => { const b = e.target.closest("[data-d]"); if (b) D.alignTo(o, al.querySelector("select").value + ":" + b.dataset.d); });
        props.appendChild(al);
      }
    }
    D.on("selection", renderProps);
    renderProps();

    /* ---------- layers ---------- */
    const layersEl = $("#cvdLayers");
    const ICON = o => o.data && o.data.role === "bg" ? "🎨" : D.isText(o) ? "T" : o.type === "image" ? "🖼" : o.type === "group" ? "📦" : "◆";
    function renderLayers() {
      const objs = canvas.getObjects(), active = canvas.getActiveObjects();
      if (!objs.length) { layersEl.innerHTML = `<p class="hint">Nothing here yet. Import an image or add text.</p>`; return; }
      layersEl.innerHTML = "";
      for (let i = objs.length - 1; i >= 0; i--) {
        const o = objs[i], d = o.data || {};
        const r = document.createElement("div");
        r.className = "cvd-layer" + (active.includes(o) ? " on" : "") + (o.visible ? "" : " hid"); r.draggable = true; r.dataset.i = i;
        r.innerHTML = `<button type="button" class="cvd-ic" data-a="vis" title="Show / hide">${o.visible ? "👁" : "·"}</button><button type="button" class="cvd-ic" data-a="lock" title="Lock / unlock">${d.locked ? "🔒" : "🔓"}</button><span class="cvd-tag">${ICON(o)}</span><span class="cvd-nm">${esc(d.name || (D.isText(o) ? o.text : o.type))}</span><button type="button" class="cvd-ic" data-a="up" title="Bring forward">↑</button><button type="button" class="cvd-ic" data-a="down" title="Send back">↓</button><button type="button" class="cvd-ic" data-a="del" title="Delete">✕</button>`;
        r.addEventListener("click", e => {
          const a = e.target.closest("[data-a]");
          if (!a) { if (o.visible && !(d.locked && false)) { canvas.setActiveObject(o); canvas.requestRenderAll(); D.emit("selection"); } return; }
          if (a.dataset.a === "vis") D.toggleVisible(o); else if (a.dataset.a === "lock") D.toggleLock(o); else if (a.dataset.a === "up") D.reorder(o, "up"); else if (a.dataset.a === "down") D.reorder(o, "down"); else if (a.dataset.a === "del") D.removeObj(o);
        });
        r.addEventListener("dragstart", e => { e.dataTransfer.setData("text/plain", String(i)); e.dataTransfer.effectAllowed = "move"; });
        r.addEventListener("dragover", e => { e.preventDefault(); r.classList.add("over"); });
        r.addEventListener("dragleave", () => r.classList.remove("over"));
        r.addEventListener("drop", e => { e.preventDefault(); r.classList.remove("over"); const from = +e.dataTransfer.getData("text/plain"); const src = objs[from]; if (src && from !== i) D.reorder(src, i); });
        layersEl.appendChild(r);
      }
    }
    D.on("layers", renderLayers); D.on("selection", renderLayers); renderLayers();

    /* ---------- checks ---------- */
    let chkTimer = null;
    function runChecks() {
      clearTimeout(chkTimer);
      chkTimer = setTimeout(() => {
        const list = CBB.CoverChecks.check(canvas.getObjects(), D.spec);
        D.lastChecks = list;
        const el = $("#cvdChecks");
        const bad = list.filter(x => x.level === "error" || x.level === "warn").length;
        $("#cvdBadge").textContent = bad ? bad + " to fix" : "all good";
        $("#cvdBadge").className = "cvd-badge " + (bad ? "bad" : "ok");
        if (!list.length) { el.innerHTML = `<p class="cvd-ok">✅ Looks good: images are sharp enough and everything sits inside the safe zone.</p>`; return; }
        el.innerHTML = list.map((x, i) => `<div class="cvd-chk ${x.level}" data-i="${i}">${x.level === "error" ? "⛔" : x.level === "warn" ? "⚠️" : "ℹ️"} ${esc(x.text)}</div>`).join("") + (bad ? "" : `<p class="cvd-ok">✅ No problems found.</p>`);
      }, 200);
    }
    $("#cvdChecks").addEventListener("click", e => { const c = e.target.closest("[data-i]"); if (!c) return; const it = D.lastChecks[+c.dataset.i]; if (it && it.obj && canvas.getObjects().includes(it.obj)) { canvas.setActiveObject(it.obj); canvas.requestRenderAll(); D.emit("selection"); } });
    D.on("changed", runChecks); D.on("layers", runChecks);
    runChecks();

    /* ---------- status, zoom, history buttons ---------- */
    D.on("zoom", () => { $("#cvdZoom").textContent = Math.round(D.zoom * 100) + "%"; $("#cvdStatus").textContent = `Canvas ${D.spec.px.W} × ${D.spec.px.H} px · ${KK.fmt(D.spec.W, D.setup.units)} × ${KK.fmt(D.spec.H, D.setup.units)} at 300 DPI`; });
    const histBtns = () => { $("#cvdUndo").disabled = !D.canUndo(); $("#cvdRedo").disabled = !D.canRedo(); };
    D.on("history", histBtns); histBtns();
    D.on("saving", () => { $("#cvdSaved").textContent = "Saving…"; });
    D.on("saved", t => { $("#cvdSaved").textContent = t ? "Autosaved " + new Date(t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "Autosave unavailable"; });

    /* ---------- exports ---------- */
    const ctrl = { beforeExport() { canvas.discardActiveObject(); }, afterExport() {} };
    const stem = () => `cover-${D.spec.binding}-${KK.round(D.spec.trimW, 3)}x${KK.round(D.spec.trimH, 3)}-${D.spec.pages}p`;
    function warnSummary() { const list = CBB.CoverChecks.check(canvas.getObjects(), D.spec).filter(x => x.level === "error" || x.level === "warn"); return list.length ? ` ${list.length} check${list.length > 1 ? "s" : ""} to review.` : ""; }
    async function busy(label, fn) {
      const el = $("#cvdStatus"); const old = el.textContent; el.textContent = label + "…";
      try { return await fn(); } catch (e) { console.error(e); toast("Export failed: " + e.message); } finally { el.textContent = old; D.emit("zoom"); }
    }
    const actions = {
      undo: () => D.undo(), redo: () => D.redo(),
      zoomIn: () => D.setZoom(D.zoom * 1.25), zoomOut: () => D.setZoom(D.zoom / 1.25), fit: () => D.fit(), zoom100: () => D.setZoom(1),
      newCover: async () => { if (canvas.getObjects().length && !confirm("Start a blank cover? Your current one will be cleared (you can undo).")) return; await D.newCover(); },
      saveProject: async () => busy("Saving project", async () => {
        const obj = await D.projectJson(true);
        api.download(new Blob([JSON.stringify(obj)], { type: "application/json" }), stem() + ".cosycover.json");
        toast("Cover project saved. It includes your images.");
      }),
      exportPdf: () => busy("Building PDF", async () => {
        const blob = await CBB.CoverExport.pdf(canvas, D.spec, ctrl);
        api.download(blob, stem() + "-KDP-wrap.pdf");
        try { api.moduleData("cover-designer").exportedPdf = true; const w = api.moduleData("book-wizard"); if (w) w.exportedCover = true; api.changed(); } catch (e) {}
        const u = D.setup.units, sp = D.spec;
        toast(`PDF ${KK.fmt(sp.W, u)} × ${KK.fmt(sp.H, u)} saved.` + warnSummary());
      }),
      exportPng: () => busy("Building PNG", async () => {
        const blob = await CBB.CoverExport.png(canvas, D.spec, ctrl);
        api.download(blob, stem() + "-300dpi.png"); toast(`PNG ${D.spec.px.W} × ${D.spec.px.H} px saved.` + warnSummary());
      }),
      exportJpg: () => busy("Building JPG", async () => {
        const mode = $("#cvdFrontMode").value;
        const r = await CBB.CoverExport.frontJpg(canvas, D.spec, ctrl, mode);
        api.download(r.blob, stem() + (mode === "ebook" ? "-front-ebook-1600x2560.jpg" : "-front.jpg")); toast(`Front JPG ${r.w} × ${r.h} px saved. ${r.note}`);
      }),
      addText: (el) => D.addText(el.dataset.k), addCurved: () => D.addCurvedText(),
      addSpine: () => D.addSpineText(), addSpineBand: () => D.addSpineBand(), addBlurb: () => D.addBlurb(), addQuote: () => D.addQuote(), addBarcodeBox: () => D.addBarcodePlaceholder(),
      addIsbn: async () => { const msg = $("#cvdIsbnMsg"); try { await D.addIsbn($("#cvdIsbn").value); msg.textContent = "Added. Check the digits match the ISBN on your KDP listing."; msg.className = "hint"; } catch (e) { msg.textContent = e.message; msg.className = "hint bad"; } },
      sample: () => loadSample(),
      openCalc: () => { const c = api.moduleData("cover-calculator"); c.setup = JSON.parse(JSON.stringify(D.setup)); c.initDone = true; api.changed(); api.navigate("cover-calculator"); }
    };
    container.addEventListener("click", e => {
      const b = e.target.closest("[data-act]"); if (!b || !actions[b.dataset.act]) return;
      if (b.dataset.act === "bgGrad") return;
      Promise.resolve(actions[b.dataset.act](b)).catch(err => { console.error(err); toast(err.message || "Something went wrong."); });
    });
    $("#cvdOpen").addEventListener("change", async e => {
      const file = e.target.files[0]; e.target.value = ""; if (!file) return;
      try { await D.loadProject(JSON.parse(await file.text())); toast("Cover opened."); } catch (err) { toast(err.message || "Could not open that file."); }
    });
    D.on("save-request", () => actions.saveProject());

    /* ---------- sample cover ---------- */
    async function makeArt() {
      const W = 2048, H = 3072, c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d");
      const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#BDEEEA"); g.addColorStop(0.55, "#6FD6D2"); g.addColorStop(1, "#1557C0"); x.fillStyle = g; x.fillRect(0, 0, W, H);
      const heart = AS.SHAPES.find(s => s.id === "heart").d, star = AS.SHAPES.find(s => s.id === "star").d, spark = AS.SHAPES.find(s => s.id === "sparkle").d, cloud = AS.SHAPES.find(s => s.id === "cloud").d;
      let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const stamp = (d, cx, cy, s, fill, rot) => { x.save(); x.translate(cx, cy); x.rotate(rot || 0); x.scale(s / 100, s / 100); x.translate(-50, -50); x.fillStyle = fill; x.fill(new Path2D(d)); x.restore(); };
      for (let i = 0; i < 70; i++) stamp(i % 3 ? star : spark, rnd() * W, rnd() * H * 0.7, 40 + rnd() * 90, i % 2 ? "rgba(255,246,227,.85)" : "rgba(255,229,154,.8)", rnd() * 1.2);
      for (let i = 0; i < 6; i++) stamp(cloud, rnd() * W, 500 + rnd() * 1500, 420 + rnd() * 380, "rgba(255,255,255,.88)", 0);
      x.fillStyle = "#FFF6E3"; x.beginPath(); x.arc(1480, 760, 260, 0, 7); x.fill(); x.fillStyle = "#6FD6D2"; x.beginPath(); x.arc(1560, 720, 230, 0, 7); x.fill();
      x.fillStyle = "#2C2A7A"; x.beginPath(); x.moveTo(0, H); x.lineTo(0, 2450); x.bezierCurveTo(500, 2200, 900, 2700, 1300, 2420); x.bezierCurveTo(1600, 2230, 1900, 2380, W, 2300); x.lineTo(W, H); x.fill();
      x.fillStyle = "#1A1850"; x.beginPath(); x.moveTo(0, H); x.lineTo(0, 2760); x.bezierCurveTo(600, 2560, 1100, 2900, 1700, 2700); x.bezierCurveTo(1900, 2640, 2000, 2700, W, 2680); x.lineTo(W, H); x.fill();
      for (let i = 0; i < 18; i++) stamp(heart, 100 + rnd() * (W - 200), 2600 + rnd() * 400, 50 + rnd() * 60, i % 2 ? "#FFC4D6" : "#FFE59A", (rnd() - .5) * .6);
      return new Promise(r => c.toBlob(r, "image/jpeg", 0.9));
    }
    async function loadSample() {
      if (canvas.getObjects().length && !confirm("Replace your current cover with the sample? (You can undo.)")) return;
      toast("Building the sample cover…");
      D.loading = true; canvas.clear(); canvas.backgroundColor = "#ffffff"; D.loading = false;
      const sp = D.spec;
      D.setBackground("gradient", { c1: "#6FD6D2", c2: "#2C2A7A", angle: 90 });
      const rec = await CBB.CoverStore.add(await makeArt(), "placeholder-art.jpg");
      await D.placeAsset(rec, "front", "fill", "Placeholder art (like a Midjourney image)");
      if (sp.spineTextAllowed || true) D.addSpineBand("#2C2A7A");
      const title = await D.addText("title"); title.set({ text: "Cosy Puzzle Book", fontSize: 54 * 300 / 72 }); title.set("top", px(sp.frontSafe.y) + px(sp.frontSafe.h) * 0.05); title.data.name = "Title";
      const sub = await D.addText("subtitle"); sub.set({ text: "Sudoku · Word Search · Mazes", top: px(sp.frontSafe.y) + px(sp.frontSafe.h) * 0.27, fontSize: 24 * 300 / 72 }); sub.data.name = "Subtitle";
      const badge = D.addShape("scallop", { fill: "#FFE59A" }); badge.set({ left: px(sp.front.x + sp.front.w * 0.5), top: px(sp.front.y + sp.front.h * 0.56) }); badge.scale(badge.scaleX * 0.62); badge.data.name = "Badge";
      const bt = await D.addText("tagline"); bt.set({ text: "100\nPUZZLES", fontFamily: "Fredoka", fontWeight: "700", fontSize: 92, width: 520, textAlign: "center", lineHeight: 0.95, fill: "#2C2A7A" }); bt.set({ left: badge.left - 260, top: badge.top - 92 }); bt.data.name = "Badge text";
      const au = await D.addText("author"); au.set({ text: "Cosy Author", top: px(sp.frontSafe.y) + px(sp.frontSafe.h) * 0.9 }); au.data.name = "Author";
      if (sp.spineTextAllowed) { const st = await D.addSpineText(); st.set({ text: "Cosy Puzzle Book  ·  Cosy Author" }); }
      const bl = await D.addBlurb(); bl.set({ fontSize: 21 * 300 / 72 }); const qq = await D.addQuote(); qq.set({ top: px(sp.backSafe.y) + px(sp.backSafe.h) * 0.62 }); D.addBarcodePlaceholder();
      canvas.discardActiveObject(); canvas.requestRenderAll(); D.commit(true); D.emit("layers"); D.emit("selection");
      D.fit();
      toast("Sample cover ready. Try dragging things, then export.");
    }
    D.loadSample = loadSample;

    /* ---------- wire up ---------- */
    const ro = new ResizeObserver(() => { if (D._autoFit !== false && els.root.offsetParent) { /* keep zoom; user controls it */ } });
    ro.observe(els.scroll);
    D.destroyUi = () => ro.disconnect();
    return D;
  }
  CBB.CoverDesignerUI = { mount };
})();
