/* Planner Maker live preview. Draws representative pages on canvas only when they are visible.
   Does not build a PDF. */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  const P = (CBB.Planner = CBB.Planner || {});

  function first(plan, test) {
    return plan.pages.findIndex(test);
  }

  function samples(plan) {
    const items = [];
    const add = (label, index) => { if (index >= 0) items.push({ label, index }); };
    add("Title", first(plan, (pg) => pg.type === "title"));
    add("Year at a glance", first(plan, (pg) => pg.type === "yearHalf"));
    add("Month opener", first(plan, (pg) => pg.type === "monthHello"));
    add("Colouring", first(plan, (pg) => pg.type === "colouring"));
    add("Month plans", first(plan, (pg) => pg.type === "monthNotes"));
    const week = first(plan, (pg) => pg.type === "weekLeft");
    add("Week spread", week);
    add("Week spread, right", week >= 0 ? week + 1 : -1);
    add("Daily page", first(plan, (pg) => pg.type === "day"));
    add("Week in review", first(plan, (pg) => pg.type === "weekReview"));
    add("Year in review", first(plan, (pg) => pg.type === "yearReview"));
    add("Back pages", first(plan, (pg) => pg.type === "contacts" && !pg.half));
    return items;
  }

  function estimate(pages) {
    const n = Math.max(0, pages | 0);
    const spine = CBB.KDP ? CBB.KDP.spineWidth(n, "white") : n * 0.002252;
    const over = n > 108;
    const cost = over ? 1 + 0.012 * n : null;
    return { pages: n, spine, cost, over108: over };
  }

  function money(n) {
    return "$" + n.toFixed(2);
  }

  function drawPage(canvas, plan, index, theme, images, cssW) {
    const page = P.Layout.PAGE;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cssH = cssW * page.h / page.w;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    canvas.style.width = cssW + "px";
    canvas.style.height = cssH + "px";
    const ctx = canvas.getContext("2d");
    const scale = canvas.width / page.w;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    P.Layout.renderPage(P.Painters.canvas(ctx, scale), plan, index, { theme, images: images || [] });
  }

  function mount(host) {
    let plan = null, theme = null, images = [], items = [], observer = null, enlarged = 0;
    host.innerHTML = `
      <div class="pl-live">
        <div class="pl-live-head">
          <h3>Live preview</h3>
          <p class="pl-live-stats" id="plLiveStats"></p>
        </div>
        <div class="pl-live-strip" id="plLiveStrip" tabindex="0" aria-label="Representative planner pages"></div>
        <p class="hint">Tap a page to enlarge it. Only the pages on screen are drawn.</p>
      </div>
      <div class="pl-live-zoom" id="plLiveZoom" hidden>
        <div class="pl-live-zoom-card" role="dialog" aria-label="Enlarged planner page">
          <div class="btn-row">
            <button type="button" class="btn ghost" id="plLivePrev">◀</button>
            <b id="plLiveZoomLabel"></b>
            <button type="button" class="btn ghost" id="plLiveNext">▶</button>
            <button type="button" class="btn" id="plLiveClose">Close</button>
          </div>
          <canvas id="plLiveZoomCanvas" width="510" height="660"></canvas>
        </div>
      </div>`;

    const strip = host.querySelector("#plLiveStrip");
    const stats = host.querySelector("#plLiveStats");
    const zoom = host.querySelector("#plLiveZoom");
    const zoomCanvas = host.querySelector("#plLiveZoomCanvas");
    const zoomLabel = host.querySelector("#plLiveZoomLabel");

    function paintVisible() {
      strip.querySelectorAll(".pl-live-thumb").forEach((btn) => {
        const canvas = btn.querySelector("canvas");
        if (!canvas || canvas.dataset.drawn === "1") return;
        const rect = btn.getBoundingClientRect();
        const rootRect = strip.getBoundingClientRect();
        const inStrip = rect.right > rootRect.left - 40 && rect.left < rootRect.right + 40;
        const inView = rect.bottom > 0 && rect.top < (window.innerHeight || 800);
        if (!inStrip || !inView) return;
        drawPage(canvas, plan, +btn.dataset.index, theme, images, 132);
        canvas.dataset.drawn = "1";
      });
    }

    function watch() {
      if (observer) observer.disconnect();
      if (typeof IntersectionObserver === "function") {
        observer = new IntersectionObserver(() => paintVisible(), { root: null, rootMargin: "80px", threshold: 0.01 });
        strip.querySelectorAll(".pl-live-thumb").forEach((btn) => observer.observe(btn));
      }
      paintVisible();
    }

    function showZoom(i) {
      if (!items.length) return;
      enlarged = (i + items.length) % items.length;
      const item = items[enlarged];
      zoom.hidden = false;
      zoomLabel.textContent = item.label + " · page " + (item.index + 1);
      const wide = Math.min(520, Math.max(260, (host.clientWidth || 520) - 48));
      drawPage(zoomCanvas, plan, item.index, theme, images, wide);
    }

    function refresh(next) {
      plan = next.plan;
      theme = next.theme;
      images = next.images || [];
      items = samples(plan);
      const info = estimate(plan.pages.length);
      const costText = info.cost == null
        ? "Print cost estimate applies over 108 pages"
        : ("Estimated US print cost " + money(info.cost) + " (estimate)");
      stats.textContent = info.pages + " pages · spine " + info.spine.toFixed(3) + " in · " + costText;
      strip.innerHTML = items.map((item, i) => `
        <button type="button" class="pl-live-thumb" data-i="${i}" data-index="${item.index}">
          <canvas width="132" height="171" aria-hidden="true"></canvas>
          <span>${item.label}</span>
        </button>`).join("");
      strip.querySelectorAll(".pl-live-thumb").forEach((btn) => {
        btn.onclick = () => showZoom(+btn.dataset.i);
      });
      if (!zoom.hidden) showZoom(enlarged);
      watch();
    }

    host.querySelector("#plLiveClose").onclick = () => { zoom.hidden = true; };
    host.querySelector("#plLivePrev").onclick = () => showZoom(enlarged - 1);
    host.querySelector("#plLiveNext").onclick = () => showZoom(enlarged + 1);
    zoom.addEventListener("click", (e) => { if (e.target === zoom) zoom.hidden = true; });
    strip.addEventListener("scroll", () => paintVisible(), { passive: true });
    window.addEventListener("scroll", () => paintVisible(), { passive: true });
    requestAnimationFrame(() => paintVisible());

    return {
      refresh,
      destroy() { if (observer) observer.disconnect(); host.innerHTML = ""; }
    };
  }

  P.Preview = { samples, estimate, mount };
})();
