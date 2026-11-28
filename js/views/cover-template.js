/* Built-in Create > Cover template (calculator + guide PNG). The full designer lives in modules/cover/. */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  function fmt(n) { return CBB.KDP.inches(n) + " in"; }

  function render(container, project, api) {
    const K = api.KDP;
    container.innerHTML = `
      <div class="view view-split">
        <div>
          <div class="card">
            <h3>Cover size</h3>
            <p class="hint">KDP wraps the cover as one file: back, spine, then front, plus 0.125 in bleed on every side. Spine width uses your interior page count and paper type.</p>
            <label class="row">Paper
              <select id="ctPaper">
                <option value="white">White (0.002252 in per page)</option>
                <option value="cream">Cream (0.0025 in per page)</option>
              </select>
            </label>
            <ul id="coverStats"></ul>
            <div class="btn-row">
              <button type="button" class="primary" id="coverBtn">Download cover template (300 dpi PNG)</button>
            </div>
          </div>
        </div>
        <div class="card">
          <h3>Template preview</h3>
          <div class="preview-wrap"><canvas id="coverPreview"></canvas></div>
          <p class="hint">Red dashed line is bleed, blue is trim and spine folds, the box on the back is reserved for KDP’s barcode (2 × 1.2 in).</p>
        </div>
      </div>`;
    const paper = container.querySelector("#ctPaper");
    paper.value = project.paper;
    paper.addEventListener("change", () => { project.paper = paper.value; api.changed(); paint(); });

    function paint() {
      const trim = K.trimById(project.trimId);
      const pages = api.Builder.pageCount(project.sections);
      const cover = K.coverSize(trim, pages, project.paper);
      const dpi = K.COVER_DPI;
      container.querySelector("#coverStats").innerHTML = [
        `<li><strong>Interior</strong> ${trim.label} · ${pages} page${pages === 1 ? "" : "s"}</li>`,
        `<li><strong>Spine</strong> ${fmt(cover.spine)} <span class="mute">(${project.paper} paper)</span></li>`,
        `<li><strong>Full cover</strong> ${fmt(cover.w)} × ${fmt(cover.h)} <span class="mute">including bleed</span></li>`,
        `<li><strong>At ${dpi} dpi</strong> ${K.px(cover.w, dpi)} × ${K.px(cover.h, dpi)} px</li>`
      ].join("");
      CBB.Cover.drawTemplate(container.querySelector("#coverPreview"), cover, 72);
    }

    container.querySelector("#coverBtn").addEventListener("click", async () => {
      try {
        const trim = K.trimById(project.trimId);
        const pages = api.Builder.pageCount(project.sections);
        const cover = K.coverSize(trim, pages, project.paper);
        const canvas = CBB.Cover.render(cover, K.COVER_DPI);
        const blob = await CBB.Cover.toBlob(canvas);
        api.download(blob, `cosy-cover-${trim.id}-${pages}p-${project.paper}-300dpi.png`);
        api.toast("Cover template downloaded.");
      } catch (e) { api.toast(e.message || "Could not build the cover."); }
    });
    paint();
  }

  CBB.registerModule({
    id: "cover-template",
    section: "create",
    label: "Cover template",
    icon: "▭",
    order: 20,
    render
  });
})();
