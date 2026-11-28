/* Cosy Book Builder: Tangent Library module loader.
   Listed in modules/manifest.js as "modules/tangent/tangent.js". Registers Create > Tangent Library. */
(() => {
  const here = (document.currentScript && document.currentScript.src) || "";
  const dir = here.replace(/tangent\.js(\?.*)?$/, "");
  const CBB = (window.CBB = window.CBB || {});
  const css = document.createElement("link"); css.rel = "stylesheet"; css.href = dir + "css/tangent.css"; document.head.appendChild(css);
  const files = ["detect", "lib", "ui"].map(n => dir + "js/" + n + ".js");
  let i = 0;
  function next() {
    if (i >= files.length) return done();
    const s = document.createElement("script"); s.src = files[i++]; s.async = false; s.onload = next;
    s.onerror = () => { console.warn("Tangent module: could not load", s.src); next(); };
    document.body.appendChild(s);
  }
  function done() {
    if (!CBB.registerModule || !CBB.TangentUI) { console.warn("Tangent module did not load fully."); return; }
    CBB.registerModule({
      id: "tangent-library", section: "create", label: "Tangent Library", icon: "📚", order: 14,
      render(container, project, api) { CBB.TangentUI.mount(container, project, api); },
      destroy() { CBB.TangentUI.unmount(); }
    });
  }
  next();
})();
