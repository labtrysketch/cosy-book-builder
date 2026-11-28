/* Built-in Create > Interior: trim, generators, page builder, preview. */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  const SWATCHES = ["#8A96B0", "#1557C0", "#2C2A7A", "#5B6490", "#6B4A3A", "#C5A07A", "#888888", "#000000"];

  function catalog() {
    return (CBB.Generators && CBB.Generators.list) ? CBB.Generators.list() : (CBB.Templates.TYPES || []).map(t => ({
      id: t.id, label: t.label, group: "Pages", variants: [], needsImage: t.id === "colouring", hasSpacing: t.id !== "blank" && t.id !== "colouring"
    }));
  }
  function typeById(id) {
    if (id === "imported") return { id: "imported", label: "Imported page", group: "Import", variants: [], needsImage: true, hasSpacing: false };
    return catalog().find(t => t.id === id) || catalog()[0];
  }

  function readImage(input) {
    const file = input.files && input.files[0];
    if (!file) return Promise.resolve(null);
    if (file.size > 8 * 1024 * 1024) return Promise.reject(new Error("Please use an image under 8 MB."));
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve({ data: r.result, name: file.name });
      r.onerror = () => reject(new Error("Could not read that image."));
      r.readAsDataURL(file);
    });
  }

  function render(container, project, api) {
    const K = api.KDP, B = api.Builder;
    const form = CBB.Project.moduleData(project, "interior-form");
    if (!form.type) Object.assign(form, { type: "lined", variant: "", count: 24, spacing: 0.35, color: "#8A96B0", image: null, imageName: "", pageNumbers: "" });

    container.innerHTML = `
      <div class="view view-split">
        <div>
          <div class="card">
            <h3>1 · Book size</h3>
            <label class="row">Trim size
              <select id="trim"></select>
            </label>
            <label class="row"><span>Bleed (0.125 in)</span>
              <input type="checkbox" id="bleed">
            </label>
            <p class="hint"><span id="sheetSize"></span><br><span id="marginReadout"></span></p>
          </div>
          <div class="card">
            <h3>2 · Interior generators</h3>
            <div class="gen-grid" id="genGrid"></div>
            <label class="row" id="variantRow">Variant
              <select id="variant"></select>
            </label>
            <label class="row" id="spacingRow">Line spacing
              <input type="range" id="spacing" min="0.15" max="0.55" step="0.01"><span id="spacingVal"></span>
            </label>
            <label class="row">Line colour
              <span class="swatches" id="swatches"><input type="color" id="color"></span>
            </label>
            <div id="colouringHint">
              <label class="btn">Upload colouring image
                <input type="file" id="tplImage" accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp" hidden>
              </label>
              <p class="hint" id="imgName"></p>
            </div>
            <label class="row" id="numbersRow"><span>Page numbers</span>
              <select id="pageNumbers">
                <option value="">None</option>
                <option value="center">Centre footer</option>
                <option value="outer">Outside footer</option>
              </select>
            </label>
            <label class="row">Add pages
              <input type="number" id="count" min="1" max="828" value="24">
            </label>
            <div class="btn-row"><button type="button" class="primary" id="addBtn">Add pages</button></div>
          </div>
          <div class="card">
            <h3>3 · Page list</h3>
            <p class="hint" id="pageCount"></p>
            <div class="section-list" id="sectionList"></div>
            <div class="btn-row">
              <label class="btn">Import PDF or PNG pages
                <input type="file" id="importPages" accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp" multiple hidden>
              </label>
            </div>
            <p class="hint">Drop in Tangent Templates (or any PDF/PNG) to add them as pages you can reorder, then export with the rest of the book.</p>
          </div>
        </div>
        <div class="card">
          <h3>Preview</h3>
          <label class="row"><span>Show margin guides</span><input type="checkbox" id="guides"></label>
          <div class="preview-wrap"><canvas id="pagePreview"></canvas></div>
          <div class="preview-nav">
            <button type="button" id="prevPage">←</button>
            <label>Page <input type="number" id="pageNum" min="1" value="1" style="width:70px"></label>
            <button type="button" id="nextPage">→</button>
          </div>
          <p class="hint" id="previewMeta"></p>
        </div>
      </div>`;

    const $ = id => container.querySelector("#" + id);
    $("trim").innerHTML = K.TRIMS.map(t => `<option value="${t.id}">${t.label}</option>`).join("");
    $("trim").value = project.trimId;
    $("bleed").checked = project.bleed;
    $("guides").checked = project.guides !== false;
    $("count").value = form.count;
    $("color").value = form.color;
    $("spacing").value = form.spacing;
    $("spacingVal").textContent = Number(form.spacing).toFixed(2) + " in";
    SWATCHES.forEach(c => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "swatch"; b.style.background = c; b.title = c;
      b.addEventListener("click", () => { form.color = c; $("color").value = c; });
      $("swatches").insertBefore(b, $("color"));
    });

    function paintGrid() {
      const grid = $("genGrid");
      grid.innerHTML = "";
      catalog().forEach(t => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "gen-tile" + (t.id === form.type ? " on" : "");
        b.innerHTML = `${t.label}${t.group ? `<small>${t.group}</small>` : ""}`;
        b.addEventListener("click", () => {
          form.type = t.id;
          form.variant = (t.variants[0] && t.variants[0].id) || "";
          if (t.defaultSpacing) form.spacing = t.defaultSpacing;
          syncForm(); paintGrid();
        });
        grid.appendChild(b);
      });
    }

    function syncForm() {
      const t = typeById(form.type);
      const vars = t.variants || [];
      $("variantRow").hidden = !vars.length;
      if (vars.length) {
        $("variant").innerHTML = vars.map(v => `<option value="${v.id}">${v.label}</option>`).join("");
        if (!vars.some(v => v.id === form.variant)) form.variant = vars[0].id;
        $("variant").value = form.variant;
        const v = vars.find(x => x.id === form.variant);
        if (v && v.spacing) { form.spacing = v.spacing; $("spacing").value = form.spacing; $("spacingVal").textContent = Number(form.spacing).toFixed(2) + " in"; }
      }
      $("spacingRow").hidden = t.hasSpacing === false;
      $("numbersRow").hidden = t.id === "blank";
      $("colouringHint").hidden = !t.needsImage;
      $("imgName").textContent = form.imageName ? "Using " + form.imageName : "";
    }

    function setupReadout() {
      const trim = K.trimById(project.trimId);
      const pages = B.pageCount(project.sections);
      const sheet = K.sheetSize(trim, project.bleed);
      const inside = K.insideMargin(pages || 24);
      const outer = K.outsideMargin(project.bleed);
      $("sheetSize").textContent = `PDF page ${K.inches(sheet.w)} × ${K.inches(sheet.h)} in`;
      $("marginReadout").textContent = `Inside (gutter) ${K.inches(inside)} in · outside, top and bottom ${K.inches(outer)} in`;
      let note = pages ? (pages + " page" + (pages === 1 ? "" : "s")) : "No pages yet — add a section to start.";
      if (pages && pages < K.MIN_PAGES) note += " · KDP paperbacks need at least 24 pages";
      if (pages && pages > K.MAX_PAGES) note += " · KDP’s usual paperback limit is 828 pages";
      if (pages && pages % 2) note += " · KDP will add a blank page to make this even";
      $("pageCount").textContent = note;
    }

    function renderSections() {
      const list = $("sectionList");
      list.innerHTML = "";
      if (!project.sections.length) {
        list.innerHTML = `<p class="hint">No sections yet. Pick a generator and click Add pages.</p>`;
        return;
      }
      let start = 1;
      project.sections.forEach((sec, idx) => {
        const t = typeById(sec.type);
        const v = (t.variants || []).find(x => x.id === sec.variant);
        const end = start + sec.count - 1;
        const row = document.createElement("div");
        row.className = "section";
        row.innerHTML = `
          <div class="sec-main">
            <strong>${sec.count} × ${t.label}${v ? " · " + v.label : ""}</strong>
            <span class="mute">pages ${start}–${end}${sec.imageName ? " · " + sec.imageName : ""}</span>
          </div>
          <div class="sec-btns">
            <button type="button" data-act="up" title="Move up">↑</button>
            <button type="button" data-act="down" title="Move down">↓</button>
            <button type="button" data-act="del" class="danger" title="Delete">Delete</button>
          </div>`;
        if (t.needsImage) {
          const lab = document.createElement("label");
          lab.className = "btn tiny";
          lab.textContent = sec.image ? "Replace image" : "Upload image";
          const inp = document.createElement("input");
          inp.type = "file"; inp.accept = "image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"; inp.hidden = true;
          inp.addEventListener("change", () => readImage(inp).then(d => { if (!d) return; sec.image = d.data; sec.imageName = d.name; api.changed(); refresh(); }).catch(e => api.toast(e.message)));
          lab.appendChild(inp);
          row.querySelector(".sec-main").appendChild(lab);
        }
        row.querySelector("[data-act=up]").disabled = idx === 0;
        row.querySelector("[data-act=down]").disabled = idx === project.sections.length - 1;
        row.addEventListener("click", ev => {
          const btn = ev.target.closest("[data-act]");
          if (!btn) return;
          const act = btn.getAttribute("data-act");
          if (act === "up") B.move(project.sections, sec.id, -1);
          if (act === "down") B.move(project.sections, sec.id, 1);
          if (act === "del") B.remove(project.sections, sec.id);
          api.changed(); refresh();
        });
        list.appendChild(row);
        start = end + 1;
      });
    }

    function preview() {
      const canvas = $("pagePreview");
      const meta = $("previewMeta");
      const pages = B.pageCount(project.sections);
      const trim = K.trimById(project.trimId);
      const sheet = K.sheetSize(trim, project.bleed);
      if (!pages) {
        const ctx = canvas.getContext("2d");
        canvas.width = 400; canvas.height = 500;
        ctx.fillStyle = "#F0FBFC"; ctx.fillRect(0, 0, 400, 500);
        ctx.fillStyle = "#5B6490"; ctx.font = "16px Avenir Next, Nunito, sans-serif";
        ctx.textAlign = "center"; ctx.fillText("Add some pages to see a preview.", 200, 250);
        meta.textContent = "No pages yet.";
        $("prevPage").disabled = true; $("nextPage").disabled = true;
        return;
      }
      const i = Math.max(0, Math.min(pages - 1, project.preview | 0));
      project.preview = i;
      const at = B.pageAt(project.sections, i);
      const margins = K.pageMargins(i, pages, project.bleed);
      const box = K.contentBox(sheet, margins);
      const wrap = canvas.parentElement;
      const scale = Math.min(Math.max(240, (wrap && wrap.clientWidth) || 420) / sheet.w, 560 / sheet.h);
      canvas.width = Math.round(sheet.w * scale);
      canvas.height = Math.round(sheet.h * scale);
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#FFF"; ctx.fillRect(0, 0, canvas.width, canvas.height);
      if (project.bleed) {
        ctx.fillStyle = "rgba(180,35,58,.06)";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "#FFF";
        ctx.fillRect(0, K.BLEED * scale, trim.w * scale, trim.h * scale);
      }
      if (project.guides) {
        ctx.strokeStyle = "rgba(21,87,192,.45)"; ctx.setLineDash([6, 4]); ctx.lineWidth = 1;
        ctx.strokeRect(box.x * scale, box.y * scale, box.w * scale, box.h * scale);
        ctx.setLineDash([]);
        if (project.bleed) {
          ctx.strokeStyle = "rgba(180,35,58,.45)";
          ctx.strokeRect(0, K.BLEED * scale, trim.w * scale, trim.h * scale);
        }
      }
      const opt = {
        spacing: at.section.spacing, color: at.section.color, image: null,
        variant: at.section.variant, opts: at.section.opts || {},
        sheet, margins, pageIndex: i, pageCount: pages
      };
      const drawT = (img) => {
        opt.image = img || null;
        const draw = (CBB.Generators && CBB.Generators.draw) || CBB.Templates.draw;
        draw(CBB.Export.canvasPainter(ctx, scale), at.section.type, box, opt);
      };
      if (at.section.image) {
        CBB.Export.loadImage(at.section.image).then(drawT).catch(() => drawT(null));
      } else drawT(null);
      const t = typeById(at.section.type);
      const side = margins.recto ? "right-hand page (gutter on the left)" : "left-hand page (gutter on the right)";
      meta.textContent = `Page ${i + 1} of ${pages} · ${t.label} · ${side}`;
      $("prevPage").disabled = i <= 0;
      $("nextPage").disabled = i >= pages - 1;
      $("pageNum").value = String(i + 1);
      $("pageNum").max = String(pages);
    }

    function refresh() {
      setupReadout();
      renderSections();
      preview();
    }

    $("trim").addEventListener("change", e => { project.trimId = e.target.value; api.changed(); refresh(); });
    $("bleed").addEventListener("change", e => { project.bleed = e.target.checked; api.changed(); refresh(); });
    $("guides").addEventListener("change", e => { project.guides = e.target.checked; api.changed(); preview(); });
    $("variant").addEventListener("change", e => { form.variant = e.target.value; syncForm(); });
    $("spacing").addEventListener("input", e => { form.spacing = Number(e.target.value); $("spacingVal").textContent = form.spacing.toFixed(2) + " in"; });
    $("color").addEventListener("input", e => { form.color = e.target.value; });
    $("count").addEventListener("change", e => { form.count = Math.max(1, Math.min(828, e.target.value | 0 || 1)); e.target.value = form.count; });
    $("tplImage").addEventListener("change", () => {
      readImage($("tplImage")).then(d => {
        if (!d) return;
        form.image = d.data; form.imageName = d.name; syncForm();
        api.toast("Image ready — add colouring pages to use it.");
      }).catch(e => api.toast(e.message));
    });
    $("pageNumbers").value = form.pageNumbers || "";
    $("pageNumbers").addEventListener("change", e => { form.pageNumbers = e.target.value; });
    $("addBtn").addEventListener("click", () => {
      const sec = B.newSection(form.type, form.count, form);
      sec.variant = form.variant || "";
      sec.opts = Object.assign({}, sec.opts, { pageNumbers: form.type === "blank" ? "" : (form.pageNumbers || "") });
      project.sections.push(sec);
      project.preview = B.pageCount(project.sections) - sec.count;
      api.changed();
      refresh();
    });
    $("importPages").addEventListener("change", ev => {
      const files = ev.target.files;
      ev.target.value = "";
      if (!files || !files.length) return;
      api.toast("Importing pages…");
      CBB.Import.filesToPages(files, (name, i, n) => {
        api.toast("Reading " + name + (n > 1 ? " (" + i + " of " + n + ")" : "") + "…");
      }).then(pages => {
        const secs = CBB.Import.toSections(pages);
        if (!secs.length) { api.toast("No pages found in that file."); return; }
        project.sections.push.apply(project.sections, secs);
        project.preview = B.pageCount(project.sections) - secs.length;
        api.changed();
        refresh();
        api.toast("Added " + secs.length + " imported page" + (secs.length === 1 ? "" : "s") + ".");
      }).catch(e => api.toast(e.message || "Could not import those pages."));
    });
    $("prevPage").addEventListener("click", () => { project.preview = Math.max(0, (project.preview | 0) - 1); api.changed(); preview(); });
    $("nextPage").addEventListener("click", () => { project.preview = (project.preview | 0) + 1; api.changed(); preview(); });
    $("pageNum").addEventListener("change", e => { project.preview = Math.max(1, e.target.value | 0) - 1; api.changed(); preview(); });

    paintGrid();
    syncForm();
    refresh();
  }

  CBB.registerModule({
    id: "interior",
    section: "create",
    label: "Interior",
    icon: "📖",
    order: 10,
    render
  });
})();
