/* Cosy Book Builder: cover module loader.
   Listed in modules/manifest.js as "modules/cover/cover.js". Loads the cover scripts next to this file,
   then registers two sidebar items: Cover Calculator and Cover Designer. */
(() => {
  const here = (document.currentScript && document.currentScript.src) || "";
  const dir = here.replace(/cover\.js(\?.*)?$/, "");
  const shellVendor = new URL("../../vendor/", dir).href;
  const CBB = (window.CBB = window.CBB || {});

  const css = document.createElement("link");
  css.rel = "stylesheet"; css.href = dir + "css/cover.css"; document.head.appendChild(css);

  const files = [];
  if (!(window.jspdf && window.jspdf.jsPDF)) files.push(shellVendor + "jspdf.umd.min.js");
  files.push(dir + "vendor/fabric.min.js", dir + "vendor/JsBarcode.all.min.js");
  ["kdp-cover", "template", "setup", "shapes", "store", "curvedtext", "warnings", "export", "designer", "designer-ui", "calculator"].forEach(n => files.push(dir + "js/" + n + ".js"));

  /* Shared hand-off used by the shell's Cover template page and the Colouring Book Maker:
     CBB.openCoverDesigner(project, api, file?) carries trim, page count and paper into the Cover Designer,
     and (optionally) drops an image straight in as the front art. */
  CBB.openCoverDesigner = (project, api, file) => {
    const md = api.moduleData("cover-designer");
    let pages = 0; try { pages = api.Builder.pageCount(project.sections); } catch (e) { /* ignore */ }
    const setup = { binding: "paperback", trimId: project.trimId, paper: project.paper === "cream" ? "bw-cream" : "bw-white" };
    if (pages) setup.pages = pages;
    md.pendingSetup = setup;
    CBB.__pendingCoverArt = file || null;
    api.changed(); api.navigate("cover-designer");
  };

  let i = 0;
  function next() {
    if (i >= files.length) return done();
    const s = document.createElement("script");
    s.src = files[i++]; s.async = false; s.onload = next;
    s.onerror = () => { console.warn("Cover module: could not load", s.src); next(); };
    document.body.appendChild(s);
  }
  let design = null;
  function done() {
    if (!CBB.registerModule || !CBB.CoverCalculator || !CBB.CoverDesignerUI) { console.warn("Cover module did not load fully."); return; }
    CBB.CoverCalculator.register();
    CBB.registerModule({
      id: "cover-designer", section: "create", label: "Cover Designer", icon: "🎨", order: 29,
      render(container, project, api) {
        CBB.__api = api;
        const md = api.moduleData("cover-designer");
        const pending = md.pendingSetup || null; delete md.pendingSetup;
        design = CBB.CoverDesignerUI.mount(container, project, api);
        design.boot(pending).then(restored => {
          requestAnimationFrame(() => design.fit());
          const art = CBB.__pendingCoverArt; CBB.__pendingCoverArt = null;
          if (art && CBB.__coverDesigner) CBB.__coverDesigner.addImageFile(art, "front", "fill").catch(e => api.toast(e.message || "Could not add that image."));
          if (restored && design.restoredAt) api.toast("Opened your last cover.");
        });
      },
      destroy() { if (design) { try { design.destroyUi(); design.destroy(); } catch (e) { /* ignore */ } design = null; } }
    });
  }
  next();
})();
