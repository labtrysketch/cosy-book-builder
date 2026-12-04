/* Cosy Book Builder: Artboards (SVG book) module loader.
   Listed in modules/manifest.js as "modules/svgpages/svgpages.js". Loads its scripts next to this file, then registers
   the sidebar item (section: create). svg2pdf.js and jsPDF load on demand from /vendor when you export. */
(() => {
  const here = (document.currentScript && document.currentScript.src) || "";
  const dir = here.replace(/svgpages\.js(\?.*)?$/, "");
  const CBB = (window.CBB = window.CBB || {});
  CBB.SvgPagesDir = dir;
  const css = document.createElement("link"); css.rel = "stylesheet"; css.href = dir + "css/svgpages.css"; document.head.appendChild(css);
  const files = ["core", "export", "bridge", "ui"].map(n => dir + "js/" + n + ".js");
  let i = 0;
  function next() {
    if (i >= files.length) return done();
    const s = document.createElement("script"); s.src = files[i++]; s.async = false; s.onload = next;
    s.onerror = () => { console.warn("Artboards module: could not load", s.src); next(); };
    document.body.appendChild(s);
  }
  function done() {
    if (!CBB.registerModule || !CBB.SvgPagesUI) { console.warn("Artboards module did not load fully."); return; }
    CBB.registerModule({
      id: "svgpages", section: "create", label: "Artboards (SVG book)", icon: "📐", order: 11,
      render(container, project, api) { CBB.SvgPagesUI.mount(container, project, api); },
      destroy() { CBB.SvgPagesUI.unmount(); }
    });
  }
  next();
})();
