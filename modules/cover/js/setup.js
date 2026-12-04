/* Shared "book setup" form (binding, paper, trim, pages, units, direction) used by the calculator and the designer. */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  const K = () => CBB.CoverKDP;

  const DEFAULT = () => ({ binding: "paperback", paper: "bw-white", trimId: "8x10", customW: 8, customH: 10, pages: 120, units: "in", rtl: false });

  function normalize(s) {
    const d = DEFAULT(), o = Object.assign(d, s || {});
    if (o.binding !== "hardcover") o.binding = "paperback";
    if (!K().PAPERS.some(p => p.id === o.paper)) o.paper = "bw-white";
    o.pages = Math.max(1, Math.min(1500, Math.round(Number(o.pages) || 1)));
    o.units = o.units === "mm" ? "mm" : "in";
    return o;
  }
  function trimDims(s) {
    if (s.trimId === "custom") return { w: Number(s.customW) || 6, h: Number(s.customH) || 9 };
    const t = K().trimById(s.trimId) || K().trimById("8x10");
    return { w: t.w, h: t.h };
  }
  function toInput(s) {
    s = normalize(s); const t = trimDims(s);
    return { binding: s.binding, paper: s.paper, trimW: t.w, trimH: t.h, pages: s.pages, rtl: s.rtl };
  }
  function compute(s) { return K().compute(toInput(s)); }

  /* Build the form into `el`. `state` is mutated in place; onChange(state) fires on every edit. */
  function build(el, state, onChange, opts = {}) {
    const KK = K();
    const uid = "cs" + Math.random().toString(36).slice(2, 7);
    const id = n => uid + n;
    el.innerHTML = `
      <div class="cvr-field"><span class="cvr-lbl">Binding</span>
        <div class="cvr-seg" data-k="binding">
          <button type="button" data-v="paperback">📖 Paperback</button>
          <button type="button" data-v="hardcover">📕 Hardcover</button>
        </div></div>
      <label class="cvr-field"><span class="cvr-lbl">Interior &amp; paper</span>
        <select id="${id("paper")}"></select></label>
      <label class="cvr-field"><span class="cvr-lbl">Trim size</span>
        <select id="${id("trim")}"></select></label>
      <div class="cvr-field cvr-custom" id="${id("custom")}" hidden>
        <span class="cvr-lbl">Custom</span>
        <span class="cvr-pair"><input type="number" step="any" id="${id("cw")}" aria-label="Custom width"> ×
        <input type="number" step="any" id="${id("ch")}" aria-label="Custom height"> <em class="cvr-unit"></em></span>
      </div>
      <label class="cvr-field"><span class="cvr-lbl">Page count</span>
        <span class="cvr-pair"><input type="number" min="1" max="1500" id="${id("pages")}">
        ${opts.interiorBtn ? `<button type="button" class="tiny" id="${id("sync")}" title="Use the page count and trim from the Interior view">↻ From interior</button>` : ""}</span></label>
      <div class="cvr-field"><span class="cvr-lbl">Units</span>
        <div class="cvr-seg" data-k="units"><button type="button" data-v="in">inches</button><button type="button" data-v="mm">mm</button></div></div>
      <div class="cvr-field"><span class="cvr-lbl">Reading</span>
        <div class="cvr-seg" data-k="rtl"><button type="button" data-v="false">Left → right</button><button type="button" data-v="true">Right → left</button></div></div>
      <p class="cvr-note" id="${id("note")}"></p>`;
    const $ = n => el.querySelector("#" + id(n));
    const paperSel = $("paper"), trimSel = $("trim"), pages = $("pages"), cw = $("cw"), ch = $("ch");

    function fillPapers() {
      const hc = state.binding === "hardcover";
      paperSel.innerHTML = KK.PAPERS.map(p => `<option value="${p.id}" ${hc && !p.hardcover ? "disabled" : ""}>${p.label}${hc && !p.hardcover ? " (not offered in hardcover)" : ""}</option>`).join("");
      if (hc && !KK.paperById(state.paper).hardcover) state.paper = "bw-white";
      paperSel.value = state.paper;
    }
    function fillTrims() {
      const hc = state.binding === "hardcover";
      const list = KK.TRIMS.filter(t => !hc || KK.HC_TRIMS.includes(t.id)).sort((a, b) => a.w - b.w || a.h - b.h);
      trimSel.innerHTML = list.map(t => `<option value="${t.id}">${KK.trimLabel(t, state.units)}</option>`).join("") + (hc ? "" : `<option value="custom">Custom size…</option>`);
      if (!list.some(t => t.id === state.trimId) && !(state.trimId === "custom" && !hc)) {
        const t = KK.trimById(state.trimId) || { w: 6, h: 9 };
        const pick = list.reduce((b, x) => (Math.abs(x.w - t.w) + Math.abs(x.h - t.h) < Math.abs(b.w - t.w) + Math.abs(b.h - t.h) ? x : b), list[0]);
        state.trimId = pick.id;
      }
      trimSel.value = state.trimId;
    }
    function sync() {
      el.querySelectorAll(".cvr-seg").forEach(seg => {
        const k = seg.dataset.k;
        seg.querySelectorAll("button").forEach(b => b.classList.toggle("on", String(state[k]) === b.dataset.v));
      });
      fillPapers(); fillTrims();
      pages.value = state.pages;
      const custom = state.trimId === "custom" && state.binding !== "hardcover";
      $("custom").hidden = !custom;
      el.querySelector(".cvr-unit").textContent = state.units;
      cw.value = KK.toUnits(state.customW, state.units, state.units === "mm" ? 1 : 3);
      ch.value = KK.toUnits(state.customH, state.units, state.units === "mm" ? 1 : 3);
      const spec = compute(state);
      const w = spec.warnings.filter(x => x.level === "error");
      $("note").innerHTML = w.length ? w.map(x => "⚠️ " + x.text).join("<br>") : (spec.spineTextAllowed ? "" : "ℹ️ " + spec.warnings.find(x => x.level === "info").text);
      $("note").className = "cvr-note" + (w.length ? " bad" : "");
    }
    function emit() { sync(); onChange(state); }
    el.querySelectorAll(".cvr-seg button").forEach(b => b.addEventListener("click", () => {
      const k = b.parentNode.dataset.k, v = b.dataset.v;
      state[k] = (k === "rtl") ? v === "true" : v;
      emit();
    }));
    paperSel.addEventListener("change", () => { state.paper = paperSel.value; emit(); });
    trimSel.addEventListener("change", () => {
      if (trimSel.value === "custom") { const t = trimDims(state); state.customW = t.w; state.customH = t.h; }
      state.trimId = trimSel.value; emit();
    });
    pages.addEventListener("input", () => { const n = Math.round(Number(pages.value)); if (n >= 1) { state.pages = Math.min(1500, n); sync2(); } });
    function sync2() { const spec = compute(state); onChange(state); const w = spec.warnings.filter(x => x.level === "error"); $("note").innerHTML = w.length ? w.map(x => "⚠️ " + x.text).join("<br>") : (spec.spineTextAllowed ? "" : "ℹ️ " + spec.warnings.find(x => x.level === "info").text); $("note").className = "cvr-note" + (w.length ? " bad" : ""); }
    pages.addEventListener("change", () => { pages.value = state.pages; });
    [cw, ch].forEach(inp => inp.addEventListener("input", () => {
      const v = KK.fromUnits(inp.value, state.units);
      if (v > 0) { if (inp === cw) state.customW = v; else state.customH = v; sync2(); }
    }));
    if (opts.interiorBtn) $("sync").addEventListener("click", () => opts.interiorBtn(state, emit));
    sync();
    return { refresh: sync };
  }

  CBB.CoverSetup = { DEFAULT, normalize, trimDims, toInput, compute, build };
})();
