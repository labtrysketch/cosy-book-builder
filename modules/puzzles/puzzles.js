/* Cosy Book Builder: Puzzle Creator module loader.
   Listed in modules/manifest.js as "modules/puzzles/puzzles.js". Loads the puzzle scripts next to this file,
   then registers the "Puzzle Creator" sidebar item (section: puzzles). The same app also runs standalone: modules/puzzles/index.html */
(() => {
  const here = (document.currentScript && document.currentScript.src) || "";
  const dir = here.replace(/puzzles\.js(\?.*)?$/, "");
  const shellVendor = new URL("../../vendor/", dir).href;
  const CBB = (window.CBB = window.CBB || {});

  const css = document.createElement("link");
  css.rel = "stylesheet"; css.href = dir + "css/puzzles.css"; document.head.appendChild(css);

  const files = [];
  if (!(window.jspdf && window.jspdf.jsPDF)) files.push(shellVendor + "jspdf.umd.min.js");
  ["rng", "themes", "crossword-data", "render", "sudoku-core", "sudoku", "wordsearch", "maze", "crossword", "scramble", "cryptogram", "kakuro", "build-yield", "book", "ui", "graded-core", "graded", "pdf-stamp", "layout-extras", "intro-pdf", "book-map", "scroll-preview", "howto-text"]
    .forEach((n) => files.push(dir + "js/" + n + ".js"));

  let i = 0;
  function next() {
    if (i >= files.length) return done();
    const s = document.createElement("script");
    s.src = files[i++]; s.async = false; s.onload = next;
    s.onerror = () => { console.warn("Puzzle module: could not load", s.src); next(); };
    document.body.appendChild(s);
  }
  function done() {
    if (!CBB.registerModule || !(window.CBBP && CBBP.ui)) { console.warn("Puzzle module did not load fully."); return; }
    CBB.registerModule({
      id: "puzzles", section: "puzzles", label: "Puzzle Creator", icon: "🧩", order: 10,
      render(container, project, api) { CBBP.ui.mount(container, { project, api }); },
      destroy() { CBBP.ui.unmount(); }
    });
  }
  next();
})();
