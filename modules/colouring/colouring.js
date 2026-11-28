/* Cosy Book Builder: Colouring Book Maker module loader.
   Listed in modules/manifest.js as "modules/colouring/colouring.js". Loads its scripts next to this file, then registers the sidebar item (section: create). */
(() => {
  const here = (document.currentScript && document.currentScript.src) || "";
  const dir = here.replace(/colouring\.js(\?.*)?$/, "");
  const shellVendor = new URL("../../vendor/", dir).href;
  const CBB = (window.CBB = window.CBB || {});
  const css = document.createElement("link"); css.rel = "stylesheet"; css.href = dir + "css/colouring.css"; document.head.appendChild(css);
  const files = [];
  if (!(window.jspdf && window.jspdf.jsPDF)) files.push(shellVendor + "jspdf.umd.min.js");
  ["cleanup", "layout", "store", "render", "build", "ui"].forEach(n => files.push(dir + "js/" + n + ".js"));
  let i = 0;
  function next() {
    if (i >= files.length) return done();
    const s = document.createElement("script"); s.src = files[i++]; s.async = false; s.onload = next;
    s.onerror = () => { console.warn("Colouring module: could not load", s.src); next(); };
    document.body.appendChild(s);
  }
  function done() {
    if (!CBB.registerModule || !CBB.ColouringUI) { console.warn("Colouring module did not load fully."); return; }
    CBB.registerModule({
      id: "colouring", section: "create", label: "Colouring Book Maker", icon: "🖍️", order: 12,
      render(container, project, api) { CBB.ColouringUI.mount(container, project, api); },
      destroy() { CBB.ColouringUI.unmount(); }
    });
  }
  next();
})();
