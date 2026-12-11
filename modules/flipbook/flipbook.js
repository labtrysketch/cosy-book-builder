/* Cosy Book Builder: Flip-book corner for Puzzle Creator books (from Sudoku Book Maker).
   Listed in modules/manifest.js as "modules/flipbook/flipbook.js". Upload an MP4 / MOV / GIF / ZIP of PNG frames (or reuse the
   frames from Page corners), turn it into clean black & white art, and it prints in the outer corner of right-hand pages
   of any Puzzle Creator book (Sudoku and every other puzzle type). Plugs in through CBBP.bookHooks. */
(() => {
  const here = (document.currentScript && document.currentScript.src) || "";
  const dir = here.replace(/flipbook\.js(\?.*)?$/, "");
  const CBB = (window.CBB = window.CBB || {});
  const css = document.createElement("link"); css.rel = "stylesheet"; css.href = dir + "css/flipbook.css"; document.head.appendChild(css);
  const files = ["omggif", "flip-core", "flip"].map(n => dir + "js/" + n + ".js");
  let i = 0;
  function next() {
    if (i >= files.length) return done();
    const s = document.createElement("script"); s.src = files[i++]; s.async = false; s.onload = next;
    s.onerror = () => { console.warn("Flip-book module: could not load", s.src); next(); };
    document.body.appendChild(s);
  }
  function done() {
    if (!CBB.registerModule || !CBB.FlipUI) { console.warn("Flip-book module did not load fully."); return; }
    CBB.registerModule({
      id: "flipbook", section: "puzzles", label: "Flip-book corner", icon: "🎞️", order: 11,
      render(container, project, api) { CBB.FlipUI.mount(container, project, api); },
      destroy() { CBB.FlipUI.unmount(); }
    });
  }
  next();
})();
