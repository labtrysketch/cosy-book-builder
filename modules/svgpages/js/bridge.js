/* Artboards (SVG book): round trip with the Cosy Vector Sketchpad (opens in a new tab, sends the edited SVG back). */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  const DEFAULT_URL = "https://cosy-vector-sketchpad.vercel.app/";
  const url = () => { try { return window.CBB_SKETCHPAD_URL || localStorage.getItem("cbb.sketchpadUrl") || DEFAULT_URL; } catch (e) { return DEFAULT_URL; } };
  const originOf = () => new URL(url(), location.href).origin;
  let win = null, ready = false, job = null, onBack = null;

  function send() {
    if (!win || win.closed || !ready || !job) return;
    win.postMessage({ type: "cbb-open", id: job.id, name: job.name, svg: job.svg }, originOf());
    job = null;
  }
  /* page = {id, name, svg}; cb(id, svgText) is called when the Sketchpad sends the edited drawing back */
  function edit(page, cb) {
    onBack = cb; job = { id: page.id, name: page.name, svg: page.svg };
    if (win && !win.closed && ready) { send(); try { win.focus(); } catch (e) {} return true; }
    ready = false;
    const u = new URL(url(), location.href); u.hash = "book-builder";
    win = window.open(u.href, "cbb-sketchpad");
    return !!win;
  }
  window.addEventListener("message", (e) => {
    if (e.origin !== originOf() || !win || e.source !== win) return;
    const d = e.data || {};
    if (d.type === "cvs-ready") { ready = true; send(); }
    else if (d.type === "cvs-save" && typeof d.svg === "string" && /<svg[\s>]/i.test(d.svg) && onBack) onBack(String(d.id), d.svg, String(d.name || ""));
  });
  CBB.SvgPagesBridge = { edit, url, originOf, isOpen: () => !!(win && !win.closed) };
})();
