/* Puzzle Creator add-on: continuous-scroll preview. Adds a Scroll / Spread toggle to the Preview card.
   Scroll (default): every page of the full book, top to bottom, drawn lazily (only pages near the view) with the
   same canvas painter as the normal preview. Spread: the original one-page sample preview, untouched.
   The choice is kept in the Puzzle Creator settings (cfg.previewView). PDF output is not touched. */
(function () {
  const NS = window.CBBP; if (!NS || !NS.ui || !NS.book) return;
  const B = NS.book;
  const css = document.createElement("style");
  css.textContent = ".pz-vtoggle{display:inline-flex;border:1.5px solid #BFD0EE;border-radius:999px;overflow:hidden;margin-left:8px}\n.pz-vtoggle button{border:0;background:#fff;color:#2C2A7A;font:inherit;font-size:13px;font-weight:700;padding:4px 11px;cursor:pointer}\n.pz-vtoggle button.pz-on{background:#1557C0;color:#fff}\n.pz-stage.pz-scrollon{flex-direction:column;align-items:center;justify-content:flex-start;gap:6px}\n.pz-stage.pz-scrollon #pz_pageCanvas{display:none}\n.pz-scroll{width:100%;display:flex;flex-direction:column;align-items:center}\n.pz-sp{display:flex;flex-direction:column;align-items:center;margin:8px 0 14px;width:100%}\n.pz-sp canvas{background:#fff;box-shadow:0 6px 20px rgba(29,36,89,.22);border-radius:3px;max-width:100%}\n.pz-sp .pz-splab{font-size:12.5px;color:#4a5170;margin-top:5px;font-weight:600}\n.pz-scrollnote{font-size:13px;color:#4a5170;margin:4px 0 2px;text-align:center}";
  document.head.appendChild(css);

  const SECT = { title: "Title page", howto: "Intro: How to Play", puzzles: "Puzzles", divider: "Answer key", solutions: "Answer key", end: "Thank-you page", notes: "Notes" };
  function label(p, i) {
    let s = SECT[p.kind] || p.kind;
    if (p.introPdf != null) s = "Intro: uploaded PDF";
    if (p.puzzles && p.puzzles.length) s += " · #" + (p.puzzles.length > 1 ? p.puzzles[0] + "–" + p.puzzles[p.puzzles.length - 1] : p.puzzles[0]);
    return "Page " + (i + 1) + " · " + s;
  }

  const origMount = NS.ui.mount;
  NS.ui.mount = function (container, ctx) {
    origMount(container, ctx);
    const L = NS.ui.live; if (!L) return;
    const root = L.root, $ = (id) => root.querySelector("#pz_" + id);
    const stage = $("stage"), sel = $("pSel"), head = root.querySelector(".pz-prevhead");
    if (!stage || !sel || !head || root.querySelector(".pz-vtoggle")) return;
    const cfg = () => L.cfg;
    const mode = () => (cfg().previewView === "spread" ? "spread" : "scroll");

    const tg = document.createElement("span"); tg.className = "pz-vtoggle"; tg.setAttribute("role", "group"); tg.setAttribute("aria-label", "Preview view");
    tg.innerHTML = '<button type="button" data-v="scroll" title="Scroll through the whole book">📜 Scroll</button><button type="button" data-v="spread" title="One page at a time (sample)">Spread</button>';
    head.querySelector("h2").after(tg);

    const list = document.createElement("div"); list.className = "pz-scroll";
    const note = document.createElement("p"); note.className = "pz-scrollnote";
    list.appendChild(note); stage.appendChild(list);

    let book = null, bookKey = "", token = 0, timer = null, io = null, far = null, items = [], cur = 0;
    const alive = () => document.body.contains(stage);
    const keyOf = () => { const c = Object.assign({}, cfg()); delete c.previewView; return JSON.stringify(c); };

    function draw(i) {
      const it = items[i]; if (!it || !book) return;
      const pc = book.cfg, sh = B.sheetFor(pc), cv = it.cv;
      const stageW = Math.min((stage.clientWidth || 640) - 36, 760), dpr = window.devicePixelRatio || 1;
      const maxH = Math.max(420, window.innerHeight - 300);
      const cssW = Math.max(240, Math.min(stageW, (maxH * sh.w) / sh.h)), px = Math.round(cssW * dpr), scale = px / sh.w;
      cv.width = px; cv.height = Math.round(sh.h * scale); cv.style.width = cssW + "px"; cv.style.height = (cssW * sh.h) / sh.w + "px";
      const c = cv.getContext("2d"); c.setTransform(scale, 0, 0, scale, 0, 0);
      c.fillStyle = "#fff"; c.fillRect(0, 0, sh.w, sh.h);
      try {
        const P = NS.canvasPainter(c, scale, NS.fontSets[pc.fontSet] || NS.fontSets.fredoka);
        const g = B.renderPage(P, pc, book.pages, i, book.pages.length);
        if ($("pGuides").checked) {
          c.save(); c.lineWidth = 1 / scale; c.setLineDash([4 / scale, 3 / scale]);
          c.strokeStyle = "rgba(31,95,201,.8)"; c.strokeRect(g.content.x, g.content.y, g.content.w, g.content.h);
          if (pc.bleed) { c.strokeStyle = "rgba(200,40,70,.8)"; c.strokeRect(g.trim.x, g.trim.y, g.trim.w, g.trim.h); }
          c.restore();
        }
        if (book.pages[i].introPdf != null) setTimeout(() => { if (items[i] === it && it.drawn) { try { B.renderPage(P, pc, book.pages, i, book.pages.length); } catch (e) {} } }, 1500);
      } catch (e) { console.error("Scroll preview page " + (i + 1), e); }
      it.drawn = true;
    }
    function undraw(i) { const it = items[i]; if (it && it.drawn) { it.cv.width = it.cv.width; it.drawn = false; } }

    function buildList() {
      if (io) io.disconnect(); if (far) far.disconnect();
      items.forEach((it) => it.el.remove()); items = [];
      const pc = book.cfg, sh = B.sheetFor(pc);
      const stageW = Math.min((stage.clientWidth || 640) - 36, 760), maxH = Math.max(420, window.innerHeight - 300);
      const cssW = Math.max(240, Math.min(stageW, (maxH * sh.w) / sh.h)), cssH = (cssW * sh.h) / sh.w;
      io = new IntersectionObserver((es) => es.forEach((e) => { const i = +e.target.dataset.i; if (e.isIntersecting && items[i] && !items[i].drawn) draw(i); }), { root: stage, rootMargin: "120% 0px" });
      far = new IntersectionObserver((es) => es.forEach((e) => { if (!e.isIntersecting) undraw(+e.target.dataset.i); }), { root: stage, rootMargin: "400% 0px" });
      book.pages.forEach((p, i) => {
        const el = document.createElement("div"); el.className = "pz-sp"; el.dataset.i = i;
        const cv = document.createElement("canvas"); cv.style.width = cssW + "px"; cv.style.height = cssH + "px"; cv.setAttribute("aria-label", label(p, i));
        const lab = document.createElement("div"); lab.className = "pz-splab"; lab.textContent = label(p, i);
        el.appendChild(cv); el.appendChild(lab); list.appendChild(el);
        items.push({ el, cv, drawn: false }); io.observe(el); far.observe(el);
      });
      fillSel();
      note.textContent = "Full book: " + book.pages.length + " pages, in order. Scroll down to see them all.";
    }
    function fillSel() {
      if (mode() !== "scroll" || !book) return;
      if (sel.options.length !== book.pages.length || sel.dataset.sp !== "1") {
        sel.innerHTML = book.pages.map((p, i) => '<option value="' + i + '">' + label(p, i).replace(/[&<>]/g, "") + "</option>").join("");
        sel.dataset.sp = "1";
      }
      if (+sel.value !== cur) sel.value = String(cur);
    }
    async function build() {
      if (mode() !== "scroll" || !alive()) return;
      const k = keyOf(); if (k === bookKey && book) { fillSel(); return; }
      const my = ++token; note.textContent = "Making the full book preview…";
      try {
        const pc = JSON.parse(JSON.stringify(cfg()));
        await NS.registerCanvasFonts(pc.fontSet);
        const b = await B.buildBook(pc, null, { get cancelled() { return my !== token; } });
        if (my !== token || !alive()) return;
        book = b; bookKey = k; cur = Math.min(cur, b.pages.length - 1);
        buildList(); jump(cur, true);
      } catch (e) { if (my === token && e.message !== "cancelled") { note.textContent = "Couldn't make the book preview: " + e.message; console.error(e); } }
    }
    function schedule(d) { clearTimeout(timer); timer = setTimeout(build, d == null ? 700 : d); }
    function jump(i, instant) {
      if (!book) return; i = Math.max(0, Math.min(book.pages.length - 1, i | 0)); cur = i;
      const it = items[i]; if (!it) return;
      if (!it.drawn) draw(i);
      const top = it.el.getBoundingClientRect().top - stage.getBoundingClientRect().top + stage.scrollTop - 8;
      stage.scrollTo({ top, behavior: instant ? "auto" : "smooth" });
      sel.value = String(i);
    }
    let st = null;
    stage.addEventListener("scroll", () => {
      if (mode() !== "scroll" || !items.length) return;
      clearTimeout(st); st = setTimeout(() => {
        const sTop = stage.getBoundingClientRect().top + 40; let best = 0;
        for (let i = 0; i < items.length; i++) { if (items[i].el.getBoundingClientRect().top <= sTop) best = i; else break; }
        cur = best; sel.value = String(best);
      }, 120);
    });

    sel.addEventListener("change", (e) => { if (mode() === "scroll") { e.stopImmediatePropagation(); jump(+sel.value); } }, true);
    [["pPrev", -1], ["pNext", 1]].forEach(([id, d]) => $(id).addEventListener("click", (e) => { if (mode() === "scroll") { e.stopImmediatePropagation(); jump(cur + d); } }, true));
    $("pGuides").addEventListener("change", () => { if (mode() === "scroll") items.forEach((it, i) => { if (it.drawn) draw(i); }); });
    new MutationObserver(() => fillSel()).observe(sel, { childList: true });

    function apply() {
      const m = mode();
      tg.querySelectorAll("button").forEach((b) => b.classList.toggle("pz-on", b.dataset.v === m));
      stage.classList.toggle("pz-scrollon", m === "scroll");
      list.hidden = m !== "scroll";
      const lvl = $("pLevel").closest("label"), shf = $("pShuffle");
      if (lvl) lvl.style.visibility = m === "scroll" ? "hidden" : ""; if (shf) shf.style.visibility = m === "scroll" ? "hidden" : "";
      $("previewNote").style.display = m === "scroll" ? "none" : "";
      if (m === "scroll") schedule(0);
      else { delete sel.dataset.sp; $("pLevel").dispatchEvent(new Event("change")); }
    }
    tg.querySelectorAll("button").forEach((b) => (b.onclick = () => { if (mode() === b.dataset.v) return; cfg().previewView = b.dataset.v; L.changed(false); apply(); }));

    const left = root.querySelector(".pz-left") || root;
    ["input", "change"].forEach((ev) => left.addEventListener(ev, () => schedule()));
    left.addEventListener("click", () => schedule(900));
    let rz = null;
    window.addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => {
      if (mode() !== "scroll" || !book) return;
      const s = stage.getBoundingClientRect();
      items.forEach((it, i) => { it.drawn = false; const r = it.el.getBoundingClientRect(); if (r.bottom > s.top - s.height && r.top < s.bottom + s.height) draw(i); });
    }, 200); });
    apply();
  };
})();
