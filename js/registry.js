/* Module registry — other features register a sidebar item and a render function. */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  const SECTIONS = [
    { id: "start",    label: "Start" },
    { id: "research", label: "Research" },
    { id: "create",   label: "Create" },
    { id: "puzzles",  label: "Puzzles" },
    { id: "listing",  label: "Listing" }
  ];
  const modules = [];

  function registerModule(def) {
    if (!def || !def.id || !def.render) {
      console.warn("CBB.registerModule: need an id and a render(container, project, api) function");
      return;
    }
    const rec = {
      id: String(def.id),
      section: SECTIONS.some(s => s.id === def.section) ? def.section : "create",
      label: def.label || def.id,
      icon: def.icon || "",
      order: def.order == null ? 100 : Number(def.order),
      render: def.render,
      destroy: def.destroy || null
    };
    const i = modules.findIndex(m => m.id === rec.id);
    if (i >= 0) modules[i] = rec;
    else modules.push(rec);
    if (typeof CBB.refreshNav === "function") CBB.refreshNav();
  }

  function getModule(id) { return modules.find(m => m.id === id) || null; }

  function listModules(section) {
    const list = section ? modules.filter(m => m.section === section) : modules.slice();
    return list.sort((a, b) => a.order - b.order || a.label.localeCompare(b.label));
  }

  /* Load script paths from modules/manifest.js in order, then call done. */
  function loadModuleScripts(done) {
    const files = window.CBB_MODULE_SCRIPTS || [];
    let i = 0;
    function next() {
      if (i >= files.length) { done && done(); return; }
      const src = files[i++];
      const s = document.createElement("script");
      s.src = src;
      s.async = false;
      s.onload = next;
      s.onerror = () => { console.warn("Could not load module script:", src); next(); };
      document.body.appendChild(s);
    }
    next();
  }

  CBB.SECTIONS = SECTIONS;
  CBB.modules = modules;
  CBB.registerModule = registerModule;
  CBB.getModule = getModule;
  CBB.listModules = listModules;
  CBB.loadModuleScripts = loadModuleScripts;
})();
