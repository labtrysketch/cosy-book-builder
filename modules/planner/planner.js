/* Cosy Book Builder: Planner Maker module loader (dated Day Planner + swappable theme packs).
   Listed in modules/manifest.js as "modules/planner/planner.js". Loads its scripts, then the theme packs
   named in themes/index.js, then registers the sidebar item (section: create). */
(() => {
  const here = (document.currentScript && document.currentScript.src) || "";
  const dir = here.replace(/planner\.js(\?.*)?$/, "");
  const CBB = (window.CBB = window.CBB || {});
  const css = document.createElement("link"); css.rel = "stylesheet"; css.href = dir + "css/planner.css"; document.head.appendChild(css);
  const css2 = document.createElement("link"); css2.rel = "stylesheet"; css2.href = dir + "css/preview.css"; document.head.appendChild(css2);
  const files = [];
  if (!(window.jspdf && window.jspdf.jsPDF)) files.push(new URL("../../vendor/jspdf.umd.min.js", dir).href);
  ["svgpath", "dates", "painters", "themes", "layout", "build", "preview", "ui"].forEach(n => files.push(dir + "js/" + n + ".js"));
  files.push(dir + "themes/index.js");
  let i = 0, packsQueued = false;
  function next() {
    if (i >= files.length) {
      if (!packsQueued && window.CBB_PLANNER_THEMES) { packsQueued = true; window.CBB_PLANNER_THEMES.forEach(t => files.push(dir + "themes/" + t + "/pack.js")); return next(); }
      return done();
    }
    const s = document.createElement("script"); s.src = files[i++]; s.async = false; s.onload = next;
    s.onerror = () => { console.warn("Planner module: could not load", s.src); next(); };
    document.body.appendChild(s);
  }
  function done() {
    if (!CBB.registerModule || !CBB.Planner || !CBB.Planner.UI) { console.warn("Planner module did not load fully."); return; }
    CBB.registerModule({
      id: "planner", section: "create", label: "Planner Maker", icon: "📅", order: 13,
      render(container, project, api) { CBB.Planner.UI.mount(container, project, api); },
      destroy() { CBB.Planner.UI.unmount(); }
    });
  }
  next();
})();
