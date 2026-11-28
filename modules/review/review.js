/* Review marks — teacher-style overlay for interior or cover PDFs.
   Marks are drawn on a separate layer. The source PDF is never modified. */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  const ID = "review";
  const RED = "#E0243A";
  const TOOLS = [
    { id: "check", label: "Check", title: "Stamp a check mark" },
    { id: "x", label: "X", title: "Stamp an X and add a comment" },
    { id: "comment", label: "Comment", title: "Pin a numbered note" },
    { id: "pen", label: "Pen", title: "Draw with a red marker" },
    { id: "delete", label: "Delete", title: "Tap a mark to remove it" }
  ];

  let cssOnce = false;
  let pdfLibPromise = null;
  const SESSION = {
    name: "", size: 0, buf: null, pdf: null, thumbs: new Map(),
    undo: [], renderTask: null, thumbTask: 0, renderGen: 0,
    stroke: null, drawing: false
  };

  function loadCss() {
    if (cssOnce) return;
    cssOnce = true;
    const l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = "modules/review/review.css";
    document.head.appendChild(l);
  }

  function loadPdfLib() {
    if (window.PDFLib) return Promise.resolve(window.PDFLib);
    if (pdfLibPromise) return pdfLibPromise;
    pdfLibPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "modules/review/pdf-lib.min.js";
      s.onload = () => window.PDFLib ? resolve(window.PDFLib) : reject(new Error("PDF export library failed to start"));
      s.onerror = () => reject(new Error("Could not load the PDF export library"));
      document.head.appendChild(s);
    }).catch((err) => { pdfLibPromise = null; throw err; });
    return pdfLibPromise;
  }

  function setupPdfJs() {
    const lib = window.pdfjsLib;
    if (!lib) throw new Error("The PDF viewer library is missing");
    if (!lib.GlobalWorkerOptions.workerSrc) {
      lib.GlobalWorkerOptions.workerSrc = "vendor/pdf.worker.min.js";
    }
    return lib;
  }

  function st(api) {
    const d = api.moduleData(ID);
    if (!Array.isArray(d.marks)) d.marks = [];
    if (d.showMarks == null) d.showMarks = true;
    if (!d.tool) d.tool = "check";
    if (!d.color) d.color = RED;
    if (!d.zoom) d.zoom = 1;
    if (d.pdfName == null) d.pdfName = "";
    if (d.pdfSize == null) d.pdfSize = 0;
    if (d.pageCount == null) d.pageCount = 0;
    if (!d.page) d.page = 1;
    if (!d.nextPin) d.nextPin = 1;
    const maxPin = (d.marks || []).reduce((n, m) => Math.max(n, m.pin || 0), 0);
    if (d.nextPin <= maxPin) d.nextPin = maxPin + 1;
    return d;
  }

  function uid() {
    return "m" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function fileMarks(d) {
    return (d.marks || []).filter((m) => m.file === d.pdfName);
  }

  function pageMarks(d, page) {
    return fileMarks(d).filter((m) => m.page === page);
  }

  function typeLabel(m) {
    if (m.type === "check") return "Check";
    if (m.type === "x") return "X";
    if (m.type === "comment") return "Comment #" + (m.pin || "");
    if (m.type === "pen") return "Pen";
    return m.type;
  }

  function escapeHtml(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /* ---------- drawing (overlay + export), in CSS-pixel space ---------- */

  function stampSize(w, h) {
    return Math.max(22, Math.min(44, Math.min(w, h) * 0.055));
  }

  function drawCheck(ctx, x, y, size, color) {
    const s = size;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2.5, s * 0.16);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(x - s * 0.38, y + s * 0.02);
    ctx.lineTo(x - s * 0.08, y + s * 0.34);
    ctx.lineTo(x + s * 0.42, y - s * 0.32);
    ctx.stroke();
    ctx.restore();
  }

  function drawX(ctx, x, y, size, color) {
    const s = size * 0.36;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2.5, size * 0.16);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x - s, y - s);
    ctx.lineTo(x + s, y + s);
    ctx.moveTo(x + s, y - s);
    ctx.lineTo(x - s, y + s);
    ctx.stroke();
    ctx.restore();
  }

  function drawPin(ctx, x, y, pin, size, color) {
    const r = Math.max(11, size * 0.42);
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.font = "bold " + Math.round(r * 1.05) + "px " + (getComputedStyle(document.body).fontFamily || "sans-serif");
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(pin || ""), x, y + 0.5);
    ctx.restore();
  }

  function drawPen(ctx, points, w, h, color) {
    if (!points || points.length < 2) return;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2, Math.min(w, h) * 0.008);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(points[0].x * w, points[0].y * h);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x * w, points[i].y * h);
    ctx.stroke();
    ctx.restore();
  }

  function drawCommentLabel(ctx, m, w, h, size, color) {
    const text = (m.comment || "").trim();
    if (!text) return;
    const x = m.x * w + size * 0.55;
    const y = m.y * h - size * 0.15;
    const maxW = Math.min(240, w * 0.45);
    ctx.save();
    ctx.font = "12px " + (getComputedStyle(document.body).fontFamily || "sans-serif");
    const words = text.split(/\s+/);
    const lines = [];
    let cur = "";
    words.forEach((word) => {
      const next = cur ? cur + " " + word : word;
      if (ctx.measureText(next).width > maxW && cur) { lines.push(cur); cur = word; }
      else cur = next;
    });
    if (cur) lines.push(cur);
    const use = lines.slice(0, 3);
    if (lines.length > 3) use[2] = use[2].replace(/.{0,3}$/, "…");
    const lineH = 16;
    const boxW = Math.min(maxW, Math.max(...use.map((t) => ctx.measureText(t).width)) + 12);
    const boxH = use.length * lineH + 8;
    let bx = x, by = y - boxH / 2;
    if (bx + boxW > w - 4) bx = m.x * w - size * 0.55 - boxW;
    if (by < 4) by = 4;
    if (by + boxH > h - 4) by = h - 4 - boxH;
    ctx.fillStyle = "rgba(255,255,255,.92)";
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(bx, by, boxW, boxH, 6);
    else ctx.rect(bx, by, boxW, boxH);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#1A1850";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    use.forEach((t, i) => ctx.fillText(t, bx + 6, by + 5 + i * lineH));
    ctx.restore();
  }

  function paintMarks(ctx, w, h, marks, opts) {
    ctx.clearRect(0, 0, w, h);
    if (opts && opts.clearOnly) return;
    const labels = !!(opts && opts.labels);
    marks.forEach((m) => {
      const color = m.color || RED;
      const size = stampSize(w, h);
      if (m.type === "pen") drawPen(ctx, m.points, w, h, color);
      else if (m.type === "check") drawCheck(ctx, m.x * w, m.y * h, size, color);
      else if (m.type === "x") drawX(ctx, m.x * w, m.y * h, size, color);
      else if (m.type === "comment") drawPin(ctx, m.x * w, m.y * h, m.pin, size, color);
      if (m.fixed && m.type === "x") {
        ctx.save();
        ctx.fillStyle = "#0F7A52";
        ctx.beginPath();
        ctx.arc(m.x * w + size * 0.38, m.y * h - size * 0.38, size * 0.16, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      if (labels && (m.type === "x" || m.type === "comment")) {
        drawCommentLabel(ctx, m, w, h, size, color);
      }
    });
  }

  function dist2(ax, ay, bx, by) { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; }

  function hitMark(marks, nx, ny, w, h) {
    const size = stampSize(w, h);
    const r = Math.max(22, size * 0.85) / Math.min(w, h);
    const r2 = r * r;
    // topmost (last drawn) first
    for (let i = marks.length - 1; i >= 0; i--) {
      const m = marks[i];
      if (m.type === "pen" && m.points && m.points.length) {
        const thresh = Math.max(0.012, (Math.min(w, h) * 0.012) / Math.min(w, h));
        const t2 = thresh * thresh;
        for (let p = 0; p < m.points.length; p++) {
          if (dist2(nx, ny, m.points[p].x, m.points[p].y) <= t2) return m;
        }
      } else if (dist2(nx, ny, m.x, m.y) <= r2) {
        return m;
      }
    }
    return null;
  }

  function normPos(ev, el) {
    const r = el.getBoundingClientRect();
    const x = (ev.clientX - r.left) / Math.max(1, r.width);
    const y = (ev.clientY - r.top) / Math.max(1, r.height);
    return {
      x: Math.max(0, Math.min(1, x)),
      y: Math.max(0, Math.min(1, y))
    };
  }

  /* ---------- module UI ---------- */

  function render(container, project, api) {
    loadCss();
    const d = st(api);
    container.innerHTML = "";
    const root = document.createElement("div");
    root.className = "view cbb-review";
    root.innerHTML = `
      <p class="hint rv-intro">Open an interior or cover PDF and mark it like a teacher: checks where it is good, an X with a note where something is wrong, or a numbered comment on a spot. Marks sit on a separate layer — the original PDF is never changed. Hide them any time. If you refresh the page, reopen the same file to see your marks again.</p>
      <div class="rv-toolbar">
        <label class="btn primary">Open PDF
          <input type="file" accept="application/pdf,.pdf" hidden class="rv-file-in">
        </label>
        <span class="rv-sep"></span>
        <div class="rv-tools" role="toolbar" aria-label="Marking tools"></div>
        <button type="button" class="ghost rv-undo">Undo</button>
        <button type="button" class="ghost rv-toggle" aria-pressed="true">Hide marks</button>
        <span class="rv-sep"></span>
        <div class="rv-zoom">
          <button type="button" class="ghost rv-zout" aria-label="Zoom out">−</button>
          <span class="rv-zlabel">Fit</span>
          <button type="button" class="ghost rv-zin" aria-label="Zoom in">+</button>
        </div>
        <span class="rv-file" title=""></span>
      </div>
      <div class="rv-body">
        <div class="rv-thumbs" aria-label="Pages"></div>
        <div class="rv-stage">
          <div class="rv-drop">
            <div>
              <strong>Drop a PDF here, or use Open PDF</strong>
              <p class="hint">Your marks are saved with this book project. The file itself stays on your device.</p>
            </div>
          </div>
          <div class="rv-stage-inner" hidden>
            <div class="rv-page">
              <canvas class="rv-pdf" aria-label="PDF page"></canvas>
              <canvas class="rv-overlay" aria-label="Marks overlay"></canvas>
            </div>
          </div>
          <div class="rv-stage-bar" hidden>
            <button type="button" class="ghost rv-prev">Previous</button>
            <span class="rv-page-ind">Page 1 of 1</span>
            <button type="button" class="ghost rv-next">Next</button>
          </div>
          <div class="rv-pop-back" hidden>
            <div class="rv-pop" role="dialog" aria-label="Comment">
              <h3 class="rv-pop-title">What’s wrong?</h3>
              <textarea class="rv-pop-text" placeholder="Write a short note…"></textarea>
              <div class="btn-row">
                <button type="button" class="primary rv-pop-save">Save comment</button>
                <button type="button" class="ghost rv-pop-cancel">Cancel</button>
              </div>
            </div>
          </div>
        </div>
        <aside class="rv-comments">
          <h3>Comments</h3>
          <p class="hint rv-c-hint">Marks for this PDF, by page. Tap one to jump there.</p>
          <div class="rv-c-list"></div>
          <div class="rv-exports">
            <button type="button" class="primary rv-fix-txt">Fix list (.txt)</button>
            <button type="button" class="ghost rv-fix-json">Fix list (.json)</button>
            <button type="button" class="ghost rv-export-pdf">Marked-up PDF</button>
          </div>
        </aside>
      </div>
    `;
    container.appendChild(root);

    const $ = (sel) => root.querySelector(sel);
    const els = {
      root, tools: $(".rv-tools"), undo: $(".rv-undo"), toggle: $(".rv-toggle"),
      fileIn: $(".rv-file-in"), fileName: $(".rv-file"),
      thumbs: $(".rv-thumbs"), drop: $(".rv-drop"),
      inner: $(".rv-stage-inner"), bar: $(".rv-stage-bar"),
      pageWrap: $(".rv-page"), pdf: $(".rv-pdf"), overlay: $(".rv-overlay"),
      prev: $(".rv-prev"), next: $(".rv-next"), pageInd: $(".rv-page-ind"),
      zout: $(".rv-zout"), zin: $(".rv-zin"), zlabel: $(".rv-zlabel"),
      list: $(".rv-c-list"), popBack: $(".rv-pop-back"),
      popTitle: $(".rv-pop-title"), popText: $(".rv-pop-text"),
      popSave: $(".rv-pop-save"), popCancel: $(".rv-pop-cancel"),
      stage: $(".rv-stage")
    };

    let popId = null;
    let popIsNew = false;
    const ctx = {
      api, d, els,
      set popId(v) { popId = v; }, get popId() { return popId; },
      set popIsNew(v) { popIsNew = v; }, get popIsNew() { return popIsNew; }
    };

    TOOLS.forEach((t) => {
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.tool = t.id;
      b.title = t.title;
      b.textContent = t.label;
      if (t.id === "x" || t.id === "pen") b.classList.add("rv-red");
      b.addEventListener("click", () => {
        d.tool = t.id;
        if (!d.showMarks) { d.showMarks = true; }
        api.changed();
        syncTools(ctx);
        paintOverlay(ctx);
      });
      els.tools.appendChild(b);
    });

    els.fileIn.addEventListener("change", (ev) => {
      const f = ev.target.files && ev.target.files[0];
      ev.target.value = "";
      if (f) openPdfFile(ctx, f);
    });

    ["dragenter", "dragover"].forEach((evName) => {
      els.stage.addEventListener(evName, (e) => {
        if (!hasPdfFile(e)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
        els.drop.classList.add("over");
      });
    });
    els.stage.addEventListener("dragleave", (e) => {
      if (!els.stage.contains(e.relatedTarget)) els.drop.classList.remove("over");
    });
    els.stage.addEventListener("drop", (e) => {
      e.preventDefault();
      els.drop.classList.remove("over");
      const f = fileFromDrop(e);
      if (f) openPdfFile(ctx, f);
    });

    els.undo.addEventListener("click", () => undoLast(ctx));
    els.toggle.addEventListener("click", () => {
      d.showMarks = !d.showMarks;
      api.changed();
      syncTools(ctx);
      paintOverlay(ctx);
    });
    els.zin.addEventListener("click", () => { d.zoom = Math.min(4, Math.round((d.zoom * 1.25) * 100) / 100); api.changed(); renderPage(ctx); });
    els.zout.addEventListener("click", () => { d.zoom = Math.max(0.4, Math.round((d.zoom / 1.25) * 100) / 100); api.changed(); renderPage(ctx); });
    els.prev.addEventListener("click", () => goPage(ctx, d.page - 1));
    els.next.addEventListener("click", () => goPage(ctx, d.page + 1));

    els.overlay.addEventListener("pointerdown", (e) => onPointerDown(ctx, e));
    els.overlay.addEventListener("pointermove", (e) => onPointerMove(ctx, e));
    els.overlay.addEventListener("pointerup", (e) => onPointerUp(ctx, e));
    els.overlay.addEventListener("pointercancel", (e) => onPointerUp(ctx, e));
    els.overlay.addEventListener("contextmenu", (e) => e.preventDefault());

    els.popSave.addEventListener("click", () => commitPop(ctx, true));
    els.popCancel.addEventListener("click", () => commitPop(ctx, false));
    els.popText.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { e.preventDefault(); commitPop(ctx, false); }
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); commitPop(ctx, true); }
    });

    root.querySelector(".rv-fix-txt").addEventListener("click", () => exportFixList(ctx, "txt"));
    root.querySelector(".rv-fix-json").addEventListener("click", () => exportFixList(ctx, "json"));
    root.querySelector(".rv-export-pdf").addEventListener("click", () => exportMarkedPdf(ctx));

    let resizeTimer = 0;
    const ro = (window.ResizeObserver && els.inner)
      ? new ResizeObserver(() => {
          clearTimeout(resizeTimer);
          resizeTimer = setTimeout(() => { if (SESSION.pdf) renderPage(ctx); }, 160);
        })
      : null;
    if (ro) ro.observe(els.inner);

    render.destroy = () => {
      SESSION.renderGen += 1;
      clearTimeout(resizeTimer);
      if (ro) { try { ro.disconnect(); } catch (e) {} }
      if (SESSION.renderTask) {
        try { SESSION.renderTask.cancel(); } catch (e) {}
        SESSION.renderTask = null;
      }
    };

    syncTools(ctx);
    refreshComments(ctx);
    restoreSession(ctx);
  }

  function hasPdfFile(e) {
    const t = e.dataTransfer;
    if (!t) return false;
    if (t.types && [].slice.call(t.types).includes("Files")) return true;
    return false;
  }
  function fileFromDrop(e) {
    const files = e.dataTransfer && e.dataTransfer.files;
    if (!files || !files.length) return null;
    const f = files[0];
    if ((f.type && f.type !== "application/pdf") && !/\.pdf$/i.test(f.name || "")) {
      return null;
    }
    return f;
  }

  function syncTools(ctx) {
    const { d, els } = ctx;
    els.tools.querySelectorAll("button").forEach((b) => {
      b.classList.toggle("on", b.dataset.tool === d.tool);
    });
    els.toggle.textContent = d.showMarks ? "Hide marks" : "Show marks";
    els.toggle.setAttribute("aria-pressed", d.showMarks ? "true" : "false");
    els.overlay.className = "rv-overlay" + (d.showMarks ? "" : " is-hidden") + " tool-" + d.tool;
    els.undo.disabled = !SESSION.undo.length;
    const z = d.zoom;
    els.zlabel.textContent = Math.abs(z - 1) < 0.03 ? "Fit" : Math.round(z * 100) + "%";
    const open = !!(SESSION.pdf && SESSION.name === d.pdfName);
    els.fileName.textContent = d.pdfName ? (open ? d.pdfName : "Reopen " + d.pdfName) : "";
    els.fileName.title = els.fileName.textContent;
  }

  function restoreSession(ctx) {
    const { d, api, els } = ctx;
    const ready = SESSION.pdf && SESSION.name && (SESSION.name === d.pdfName || !d.pdfName);
    if (ready) {
      d.pdfName = SESSION.name;
      d.pdfSize = SESSION.size;
      d.pageCount = SESSION.pdf.numPages;
      if (d.page > d.pageCount) d.page = 1;
      api.changed();
      showViewer(ctx, true);
      renderPage(ctx);
      buildThumbs(ctx);
      refreshComments(ctx);
      return;
    }
    showViewer(ctx, false);
    if (d.pdfName) {
      els.drop.querySelector("strong").textContent = "Reopen “" + d.pdfName + "” to see your marks";
      const n = fileMarks(d).length;
      els.drop.querySelector(".hint").textContent = n
        ? ("You have " + n + " mark" + (n === 1 ? "" : "s") + " saved for this file. Open the same PDF — the original is never changed.")
        : "Your marks are saved with this book project. The file itself stays on your device.";
    }
  }

  function showViewer(ctx, on) {
    const { els } = ctx;
    els.drop.hidden = !!on;
    els.inner.hidden = !on;
    els.bar.hidden = !on;
  }

  async function openPdfFile(ctx, file) {
    const { d, api, els } = ctx;
    if (!file) return;
    try {
      setupPdfJs();
      api.toast("Opening " + file.name + "…");
      const buf = await file.arrayBuffer();
      const copy = buf.slice(0);
      const lib = setupPdfJs();
      const pdf = await lib.getDocument({ data: new Uint8Array(buf) }).promise;
      SESSION.name = file.name;
      SESSION.size = file.size || copy.byteLength;
      SESSION.buf = copy;
      SESSION.pdf = pdf;
      SESSION.thumbs = new Map();
      SESSION.undo = [];
      SESSION.thumbTask += 1;
      if (d.pdfName && d.pdfName !== file.name) {
        // keep marks for the previous file; switch current
      }
      d.pdfName = file.name;
      d.pdfSize = SESSION.size;
      d.pageCount = pdf.numPages;
      d.page = 1;
      api.changed();
      showViewer(ctx, true);
      syncTools(ctx);
      refreshComments(ctx);
      await renderPage(ctx);
      buildThumbs(ctx);
      api.toast("Opened " + file.name + " · " + pdf.numPages + " page" + (pdf.numPages === 1 ? "" : "s") + ". Marks are on a separate layer.");
    } catch (e) {
      console.error(e);
      api.toast(e.message || "Could not open that PDF.");
    }
  }

  function goPage(ctx, page) {
    const { d, api } = ctx;
    if (!SESSION.pdf) return;
    const next = Math.max(1, Math.min(SESSION.pdf.numPages, page));
    if (next === d.page) return;
    d.page = next;
    api.changed();
    renderPage(ctx);
    refreshComments(ctx);
  }

  async function renderPage(ctx) {
    const { d, els, api } = ctx;
    if (!SESSION.pdf) return;
    const gen = ++SESSION.renderGen;
    const pageNo = Math.max(1, Math.min(SESSION.pdf.numPages, d.page || 1));
    d.page = pageNo;
    try {
      if (SESSION.renderTask) {
        try { SESSION.renderTask.cancel(); } catch (e) {}
        SESSION.renderTask = null;
      }
      const page = await SESSION.pdf.getPage(pageNo);
      if (gen !== SESSION.renderGen) return;
      const unscaled = page.getViewport({ scale: 1 });
      const area = els.inner;
      const availW = Math.max(200, area.clientWidth - 28);
      const availH = Math.max(240, area.clientHeight - 16);
      const fit = Math.min(availW / unscaled.width, availH / unscaled.height);
      const cssScale = fit * (d.zoom || 1);
      const dpr = Math.max(1, Math.min(2.5, window.devicePixelRatio || 1));
      const viewport = page.getViewport({ scale: cssScale * dpr });
      const cssW = Math.max(1, Math.round(unscaled.width * cssScale));
      const cssH = Math.max(1, Math.round(unscaled.height * cssScale));
      els.pdf.width = viewport.width;
      els.pdf.height = viewport.height;
      els.pdf.style.width = cssW + "px";
      els.pdf.style.height = cssH + "px";
      els.overlay.width = viewport.width;
      els.overlay.height = viewport.height;
      els.overlay.style.width = cssW + "px";
      els.overlay.style.height = cssH + "px";
      els.pageWrap.style.width = cssW + "px";
      els.pageWrap.style.height = cssH + "px";
      const pdfCtx = els.pdf.getContext("2d", { alpha: false });
      pdfCtx.setTransform(1, 0, 0, 1, 0, 0);
      pdfCtx.fillStyle = "#fff";
      pdfCtx.fillRect(0, 0, els.pdf.width, els.pdf.height);
      SESSION.renderTask = page.render({ canvasContext: pdfCtx, viewport });
      await SESSION.renderTask.promise;
      SESSION.renderTask = null;
      if (gen !== SESSION.renderGen) return;
      paintOverlay(ctx);
      els.pageInd.textContent = "Page " + pageNo + " of " + SESSION.pdf.numPages;
      els.prev.disabled = pageNo <= 1;
      els.next.disabled = pageNo >= SESSION.pdf.numPages;
      syncTools(ctx);
      highlightThumb(ctx);
    } catch (e) {
      if (e && e.name === "RenderingCancelledException") return;
      console.error(e);
      api.toast(e.message || "Could not draw that page.");
    }
  }

  function paintOverlay(ctx) {
    const { d, els } = ctx;
    const c = els.overlay;
    const draw = c.getContext("2d");
    const dpr = c.width / Math.max(1, c.clientWidth || c.width);
    draw.setTransform(dpr, 0, 0, dpr, 0, 0);
    const w = c.clientWidth || (c.width / dpr);
    const h = c.clientHeight || (c.height / dpr);
    if (!d.showMarks) {
      draw.clearRect(0, 0, w, h);
      return;
    }
    paintMarks(draw, w, h, pageMarks(d, d.page), { labels: false });
    if (SESSION.stroke && SESSION.stroke.points && SESSION.stroke.points.length) {
      drawPen(draw, SESSION.stroke.points, w, h, d.color || RED);
    }
  }

  function highlightThumb(ctx) {
    const { d, els } = ctx;
    els.thumbs.querySelectorAll(".rv-thumb").forEach((b) => {
      const n = Number(b.dataset.page);
      b.classList.toggle("on", n === d.page);
    });
    const on = els.thumbs.querySelector(".rv-thumb.on");
    if (on && on.scrollIntoView) on.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  async function buildThumbs(ctx) {
    const { d, els, api } = ctx;
    if (!SESSION.pdf) return;
    const task = SESSION.thumbTask;
    const pdf = SESSION.pdf;
    els.thumbs.innerHTML = "";
    for (let i = 1; i <= pdf.numPages; i++) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "rv-thumb" + (i === d.page ? " on" : "");
      btn.dataset.page = String(i);
      btn.innerHTML = '<span class="rv-num">' + i + "</span>";
      const nMarks = pageMarks(d, i).length;
      if (nMarks) {
        const badge = document.createElement("span");
        badge.className = "rv-badge";
        badge.textContent = String(nMarks);
        btn.appendChild(badge);
      }
      btn.addEventListener("click", () => goPage(ctx, i));
      els.thumbs.appendChild(btn);
    }
    // fill thumbnails progressively
    for (let i = 1; i <= pdf.numPages; i++) {
      if (SESSION.thumbTask !== task) return;
      try {
        let url = SESSION.thumbs.get(i);
        if (!url) {
          const page = await pdf.getPage(i);
          const vp0 = page.getViewport({ scale: 1 });
          const scale = 88 / vp0.width;
          const vp = page.getViewport({ scale });
          const c = document.createElement("canvas");
          c.width = Math.max(1, Math.round(vp.width));
          c.height = Math.max(1, Math.round(vp.height));
          await page.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise;
          url = c.toDataURL("image/jpeg", 0.7);
          SESSION.thumbs.set(i, url);
        }
        const btn = els.thumbs.querySelector('.rv-thumb[data-page="' + i + '"]');
        if (btn && !btn.querySelector("img")) {
          const img = document.createElement("img");
          img.alt = "Page " + i;
          img.src = url;
          btn.insertBefore(img, btn.firstChild);
        }
      } catch (e) {
        if (e && e.name === "RenderingCancelledException") continue;
      }
    }
  }

  function refreshThumbsBadges(ctx) {
    const { d, els } = ctx;
    els.thumbs.querySelectorAll(".rv-thumb").forEach((btn) => {
      const i = Number(btn.dataset.page);
      const n = pageMarks(d, i).length;
      let badge = btn.querySelector(".rv-badge");
      if (n && !badge) {
        badge = document.createElement("span");
        badge.className = "rv-badge";
        btn.appendChild(badge);
      }
      if (n) badge.textContent = String(n);
      else if (badge) badge.remove();
    });
  }

  function refreshComments(ctx) {
    const { d, els } = ctx;
    const list = els.list;
    list.innerHTML = "";
    const marks = fileMarks(d).slice().sort((a, b) => a.page - b.page || (a.pin || 0) - (b.pin || 0) || String(a.id).localeCompare(String(b.id)));
    if (!d.pdfName) {
      list.innerHTML = '<p class="hint">Open a PDF to start marking.</p>';
      return;
    }
    if (!marks.length) {
      list.innerHTML = '<p class="hint">No marks yet on this file. Use Check, X, Comment or Pen on a page.</p>';
      return;
    }
    marks.forEach((m) => {
      const item = document.createElement("button");
      item.type = "button";
      item.className = "rv-item" + (m.fixed ? " fixed" : "");
      const kind = document.createElement("div");
      kind.className = "rv-k";
      const left = document.createElement("span");
      left.className = "type-" + m.type;
      left.textContent = "Page " + m.page + " · " + typeLabel(m);
      kind.appendChild(left);
      item.appendChild(kind);
      if (m.comment) {
        const p = document.createElement("p");
        p.textContent = m.comment;
        item.appendChild(p);
      } else if (m.type === "x" || m.type === "comment") {
        const p = document.createElement("p");
        p.className = "mute";
        p.textContent = "No comment yet";
        item.appendChild(p);
      }
      if (m.type === "x") {
        const lab = document.createElement("label");
        lab.className = "rv-fix";
        const box = document.createElement("input");
        box.type = "checkbox";
        box.checked = !!m.fixed;
        box.addEventListener("click", (e) => e.stopPropagation());
        box.addEventListener("change", (e) => {
          e.stopPropagation();
          m.fixed = !!box.checked;
          ctx.api.changed();
          item.classList.toggle("fixed", m.fixed);
          paintOverlay(ctx);
        });
        lab.appendChild(box);
        lab.appendChild(document.createTextNode("Fixed"));
        item.appendChild(lab);
      }
      item.addEventListener("click", () => {
        goPage(ctx, m.page);
        if (m.type === "x" || m.type === "comment") openPop(ctx, m, false);
      });
      list.appendChild(item);
    });
  }

  function pushUndo(ctx, action) {
    SESSION.undo.push(action);
    if (SESSION.undo.length > 80) SESSION.undo.shift();
    ctx.els.undo.disabled = false;
  }

  function addMark(ctx, mark, undoable) {
    const { d, api } = ctx;
    d.marks.push(mark);
    if (undoable !== false) pushUndo(ctx, { kind: "add", id: mark.id });
    api.changed();
    paintOverlay(ctx);
    refreshComments(ctx);
    refreshThumbsBadges(ctx);
  }

  function removeMark(ctx, id, undoable) {
    const { d, api } = ctx;
    const i = d.marks.findIndex((m) => m.id === id);
    if (i < 0) return;
    const mark = d.marks[i];
    d.marks.splice(i, 1);
    if (undoable !== false) pushUndo(ctx, { kind: "remove", mark });
    api.changed();
    paintOverlay(ctx);
    refreshComments(ctx);
    refreshThumbsBadges(ctx);
  }

  function undoLast(ctx) {
    const act = SESSION.undo.pop();
    if (!act) return;
    if (act.kind === "add") removeMark(ctx, act.id, false);
    else if (act.kind === "remove") addMark(ctx, act.mark, false);
    else if (act.kind === "edit") {
      const m = ctx.d.marks.find((x) => x.id === act.id);
      if (m) { m.comment = act.before; ctx.api.changed(); refreshComments(ctx); }
    }
    ctx.els.undo.disabled = !SESSION.undo.length;
  }

  function onPointerDown(ctx, e) {
    const { d, els } = ctx;
    if (!SESSION.pdf || !d.showMarks) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    try { els.overlay.setPointerCapture(e.pointerId); } catch (err) {}
    const pos = normPos(e, els.overlay);
    const w = els.overlay.clientWidth, h = els.overlay.clientHeight;
    if (d.tool === "delete") {
      const hit = hitMark(pageMarks(d, d.page), pos.x, pos.y, w, h);
      if (hit) removeMark(ctx, hit.id, true);
      return;
    }
    if (d.tool === "pen") {
      SESSION.drawing = true;
      SESSION.stroke = { points: [pos] };
      paintOverlay(ctx);
      return;
    }
    const hit = hitMark(pageMarks(d, d.page), pos.x, pos.y, w, h);
    if (hit && (hit.type === "x" || hit.type === "comment") && d.tool !== "pen") {
      openPop(ctx, hit, false);
      return;
    }
    if (d.tool === "check" || d.tool === "x" || d.tool === "comment") {
      const mark = {
        id: uid(),
        file: d.pdfName,
        page: d.page,
        type: d.tool,
        x: pos.x,
        y: pos.y,
        comment: "",
        fixed: false,
        color: d.color || RED
      };
      if (d.tool === "comment") { mark.pin = d.nextPin++; }
      addMark(ctx, mark, true);
      if (d.tool === "x" || d.tool === "comment") openPop(ctx, mark, true);
    }
  }

  function onPointerMove(ctx, e) {
    if (!SESSION.drawing || !SESSION.stroke) return;
    e.preventDefault();
    const pos = normPos(e, ctx.els.overlay);
    const last = SESSION.stroke.points[SESSION.stroke.points.length - 1];
    if (!last || dist2(pos.x, pos.y, last.x, last.y) > 0.0000004) SESSION.stroke.points.push(pos);
    paintOverlay(ctx);
  }

  function onPointerUp(ctx, e) {
    const { d, els } = ctx;
    if (SESSION.drawing && SESSION.stroke) {
      e.preventDefault();
      if (SESSION.stroke.points.length >= 2) {
        addMark(ctx, {
          id: uid(),
          file: d.pdfName,
          page: d.page,
          type: "pen",
          x: SESSION.stroke.points[0].x,
          y: SESSION.stroke.points[0].y,
          points: SESSION.stroke.points.slice(),
          comment: "",
          color: d.color || RED
        }, true);
      }
    }
    SESSION.drawing = false;
    SESSION.stroke = null;
    paintOverlay(ctx);
    try { els.overlay.releasePointerCapture(e.pointerId); } catch (err) {}
  }

  function openPop(ctx, mark, isNew) {
    const { els } = ctx;
    ctx.popId = mark.id;
    ctx.popIsNew = !!isNew;
    els.popTitle.textContent = mark.type === "comment"
      ? ("Comment #" + (mark.pin || "") )
      : "What’s wrong?";
    els.popText.value = mark.comment || "";
    els.popBack.hidden = false;
    setTimeout(() => { try { els.popText.focus(); } catch (e) {} }, 50);
  }

  function commitPop(ctx, save) {
    const { d, api, els } = ctx;
    const id = ctx.popId;
    els.popBack.hidden = true;
    if (!id) return;
    const mark = d.marks.find((m) => m.id === id);
    ctx.popId = null;
    if (!mark) return;
    if (save) {
      const before = mark.comment || "";
      const next = els.popText.value.trim();
      if (before !== next) {
        mark.comment = next;
        pushUndo(ctx, { kind: "edit", id: mark.id, before });
        api.changed();
        refreshComments(ctx);
      }
    } else if (ctx.popIsNew && !mark.comment) {
      // Keep a new X even without a comment; only drop an empty new pin if they cancel? Keep both.
    }
    ctx.popIsNew = false;
  }

  /* ---------- exports ---------- */

  function exportPayload(d) {
    const marks = fileMarks(d).slice().sort((a, b) => {
      const af = (a.type === "x" && !a.fixed) ? 0 : 1;
      const bf = (b.type === "x" && !b.fixed) ? 0 : 1;
      return af - bf || a.page - b.page || (a.pin || 0) - (b.pin || 0);
    });
    return {
      pdfName: d.pdfName || "",
      pageCount: d.pageCount || 0,
      exportedAt: new Date().toISOString(),
      note: "Marks are on a separate layer. The original PDF was not modified.",
      marks: marks.map((m) => ({
        id: m.id,
        page: m.page,
        position: m.type === "pen"
          ? { x: +(m.x || 0).toFixed(4), y: +(m.y || 0).toFixed(4), points: (m.points || []).map((p) => ({ x: +p.x.toFixed(4), y: +p.y.toFixed(4) })) }
          : { x: +m.x.toFixed(4), y: +m.y.toFixed(4) },
        type: m.type,
        pin: m.pin || null,
        comment: m.comment || "",
        fixed: !!m.fixed
      }))
    };
  }

  function exportFixList(ctx, kind) {
    const { d, api } = ctx;
    if (!d.pdfName) { api.toast("Open a PDF first."); return; }
    if (!fileMarks(d).length) { api.toast("There are no marks to export yet."); return; }
    const data = exportPayload(d);
    const base = (d.pdfName || "review").replace(/\.pdf$/i, "") + "-fix-list";
    if (kind === "json") {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      api.download(blob, base + ".json");
      api.toast("Saved " + base + ".json");
      return;
    }
    const lines = [];
    lines.push("Fix list for " + data.pdfName);
    lines.push("Exported " + data.exportedAt);
    lines.push(data.note);
    lines.push("");
    data.marks.forEach((m) => {
      const pos = m.position;
      const where = "Page " + m.page + " · " + Math.round(pos.x * 100) + "%, " + Math.round(pos.y * 100) + "% from top-left";
      const typ = m.type === "comment" ? "Comment #" + (m.pin || "") : (m.type === "x" ? "X" : m.type === "check" ? "Check" : "Pen");
      lines.push(where + " — " + typ + (m.type === "x" ? (m.fixed ? " (fixed)" : " (open)") : ""));
      if (m.comment) lines.push("  " + m.comment.replace(/\n/g, "\n  "));
      lines.push("");
    });
    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    api.download(blob, base + ".txt");
    api.toast("Saved " + base + ".txt");
  }

  function overlayPngForPage(d, pageNo, visW, visH) {
    const c = document.createElement("canvas");
    const scale = 2;
    c.width = Math.max(1, Math.round(visW * scale));
    c.height = Math.max(1, Math.round(visH * scale));
    const ctx2 = c.getContext("2d");
    ctx2.setTransform(scale, 0, 0, scale, 0, 0);
    paintMarks(ctx2, visW, visH, pageMarks(d, pageNo), { labels: true });
    return new Promise((resolve) => c.toBlob((b) => resolve(b), "image/png"));
  }

  function imagePlacement(width, height, angle) {
    const r = ((angle % 360) + 360) % 360;
    if (r === 90) return { x: width, y: 0, w: height, h: width, rotate: 90 };
    if (r === 180) return { x: width, y: height, w: width, h: height, rotate: 180 };
    if (r === 270) return { x: 0, y: height, w: height, h: width, rotate: 270 };
    return { x: 0, y: 0, w: width, h: height, rotate: 0 };
  }

  async function exportMarkedPdf(ctx) {
    const { d, api } = ctx;
    if (!SESSION.buf || SESSION.name !== d.pdfName) {
      api.toast("Reopen “" + (d.pdfName || "the PDF") + "” first so a marked copy can be made. The original is never changed.");
      return;
    }
    if (!fileMarks(d).length) { api.toast("There are no marks to flatten yet."); return; }
    try {
      api.toast("Building a marked copy…");
      const PDFLib = await loadPdfLib();
      const src = await PDFLib.PDFDocument.load(SESSION.buf.slice(0), { ignoreEncryption: true });
      const out = await PDFLib.PDFDocument.create();
      const copied = await out.copyPages(src, src.getPageIndices());
      const pagesWithMarks = new Set(fileMarks(d).map((m) => m.page));
      for (let i = 0; i < copied.length; i++) {
        const page = copied[i];
        out.addPage(page);
        const pageNo = i + 1;
        if (!pagesWithMarks.has(pageNo)) continue;
        const { width, height } = page.getSize();
        const angle = (page.getRotation() && page.getRotation().angle) || 0;
        const r = ((angle % 360) + 360) % 360;
        const visW = (r === 90 || r === 270) ? height : width;
        const visH = (r === 90 || r === 270) ? width : height;
        const blob = await overlayPngForPage(d, pageNo, visW, visH);
        if (!blob) continue;
        const bytes = new Uint8Array(await blob.arrayBuffer());
        const img = await out.embedPng(bytes);
        const place = imagePlacement(width, height, r);
        const opts = { x: place.x, y: place.y, width: place.w, height: place.h };
        if (place.rotate) opts.rotate = PDFLib.degrees(place.rotate);
        page.drawImage(img, opts);
      }
      // Fix-list appendix page
      const listing = out.addPage([612, 792]);
      const font = await out.embedFont(PDFLib.StandardFonts.Helvetica);
      const bold = await out.embedFont(PDFLib.StandardFonts.HelveticaBold);
      let y = 750;
      listing.drawText("Fix list", { x: 50, y, font: bold, size: 18, color: PDFLib.rgb(0.1, 0.09, 0.31) });
      y -= 26;
      listing.drawText("For " + (d.pdfName || "PDF") + " — a copy; the original was not changed.", {
        x: 50, y, font, size: 10, color: PDFLib.rgb(0.35, 0.39, 0.56)
      });
      y -= 20;
      const payload = exportPayload(d);
      let appendix = listing;
      payload.marks.forEach((m) => {
        if (y < 72) {
          appendix = out.addPage([612, 792]);
          y = 750;
        }
        const typ = m.type === "comment" ? "Comment #" + (m.pin || "") : (m.type === "x" ? "X" : m.type === "check" ? "Check" : "Pen");
        const head = "Page " + m.page + " — " + typ + (m.type === "x" ? (m.fixed ? " (fixed)" : " (open)") : "");
        appendix.drawText(head, { x: 50, y, font: bold, size: 11, color: PDFLib.rgb(0.88, 0.14, 0.23) });
        y -= 16;
        if (m.comment) {
          wrapText(m.comment, font, 11, 512).forEach((ln) => {
            if (y < 48) { appendix = out.addPage([612, 792]); y = 750; }
            appendix.drawText(ln, { x: 62, y, font, size: 11, color: PDFLib.rgb(0.1, 0.09, 0.31) });
            y -= 15;
          });
        }
        y -= 6;
      });
      const bytes = await out.save();
      const name = (d.pdfName || "review").replace(/\.pdf$/i, "") + "-reviewed.pdf";
      api.download(new Blob([bytes], { type: "application/pdf" }), name);
      api.toast("Saved " + name + " (a copy — the original is unchanged).");
    } catch (e) {
      console.error(e);
      api.toast(e.message || "Could not build the marked-up PDF.");
    }
  }

  function wrapText(text, font, size, maxW) {
    const words = String(text || "").split(/\s+/);
    const lines = [];
    let cur = "";
    words.forEach((w) => {
      const next = cur ? cur + " " + w : w;
      const width = font.widthOfTextAtSize(next, size);
      if (width > maxW && cur) { lines.push(cur); cur = w; }
      else cur = next;
    });
    if (cur) lines.push(cur);
    return lines.length ? lines : [""];
  }

  function destroy() {
    if (typeof render.destroy === "function") render.destroy();
  }

  if (CBB.registerModule) {
    CBB.registerModule({
      id: ID,
      section: "listing",
      label: "Review marks",
      icon: "✅",
      order: 20,
      render,
      destroy
    });
  } else {
    console.warn("CBB.registerModule not found; Review marks module not registered");
  }
})();
