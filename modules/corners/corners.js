/* Cosy Book Builder: Page corners module loader (batch page numbers + flip-book corner animation).
   Listed in modules/manifest.js as "modules/corners/corners.js". It adds its drawings to the Artboards (SVG book) pages
   through CBB.SvgPagesOverlays, so they appear in the Artboards preview and in the exported PDF (frames stay vector). */
(() => {
  const here = (document.currentScript && document.currentScript.src) || "";
  const dir = here.replace(/corners\.js(\?.*)?$/, "");
  const CBB = (window.CBB = window.CBB || {});
  CBB.CornersDir = dir;
  const css = document.createElement("link"); css.rel = "stylesheet"; css.href = dir + "css/corners.css"; document.head.appendChild(css);
  const files = ["logic", "store", "ui"].map(n => dir + "js/" + n + ".js");
  let i = 0;
  function next() {
    if (i >= files.length) return done();
    const s = document.createElement("script"); s.src = files[i++]; s.async = false; s.onload = next;
    s.onerror = () => { console.warn("Page corners module: could not load", s.src); next(); };
    document.body.appendChild(s);
  }
  function done() {
    if (!CBB.registerModule || !CBB.CornersUI || !CBB.CornersLogic) { console.warn("Page corners module did not load fully."); return; }
    CBB.SvgPagesOverlays = CBB.SvgPagesOverlays || [];
    CBB.SvgPagesOverlays.push((L, i) => {
      const d = L.project && L.project.data && L.project.data.corners; if (!d) return [];
      const st = CBB.CornersLogic.merge(d);
      if (!st.numbers.on && !(st.flip.on && st.flip.frames.length)) return [];
      return CBB.CornersLogic.items(L.seq, i, L.boxFor(i), st);
    });
    CBB.registerModule({
      id: "corners", section: "create", label: "Page corners", icon: "🔢", order: 11.5,
      render(container, project, api) { CBB.CornersUI.mount(container, project, api); },
      destroy() { CBB.CornersUI.unmount(); }
    });
  }
  next();
})();
