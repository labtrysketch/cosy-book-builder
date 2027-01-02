/* Shell: sidebar, routing, autosave, project chrome. */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  const $ = id => document.getElementById(id);
  let project = CBB.Project.defaults();
  let activeId = "book-wizard";
  let saveTimer = 0;
  let currentMod = null;

  function toast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove("show"), 2800);
  }

  function download(blob, filename) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  function apiFor(mod) {
    return {
      project,
      moduleData(id) { return CBB.Project.moduleData(project, id || (mod && mod.id)); },
      changed() { scheduleSave(); updateChrome(); },
      navigate(id) { show(id); },
      toast,
      download,
      KDP: CBB.KDP,
      Builder: CBB.Builder,
      Export: CBB.Export,
      Cover: CBB.Cover,
      Generators: CBB.Generators || CBB.Templates
    };
  }

  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      const ok = CBB.Project.saveLocal(project);
      if (!ok && !scheduleSave._warned) {
        scheduleSave._warned = true;
        toast("This book is too large for cookie-style autosave, so it’s kept in this browser’s private storage. Use Save JSON for a backup.");
      }
    }, 400);
  }

  function updateChrome() {
    let pages = CBB.Builder.pageCount(project.sections);
    const puzzleData = project.data && project.data.puzzles;
    if (!pages && puzzleData && puzzleData.pageCount) pages = puzzleData.pageCount;
    if (!pages && puzzleData && puzzleData.cfg && window.CBBP && CBBP.book && CBBP.book.estimatePages) {
      pages = CBBP.book.estimatePages(puzzleData.cfg);
    }
    const trim = CBB.KDP.trimById(project.trimId);
    const parts = [project.name || "Untitled book", trim.label, pages + " page" + (pages === 1 ? "" : "s")];
    if (project.bleed) parts.push("with bleed");
    $("chromeStats").textContent = parts.join(" · ");
    $("exportPdf").disabled = !pages;
    if ($("projName").value !== project.name) $("projName").value = project.name;
    const mod = CBB.getModule(activeId);
    $("viewTitle").textContent = mod ? mod.label : "Cosy Book Builder";
  }

  function refreshNav() {
    const nav = $("sideNav");
    const html = CBB.SECTIONS.map(sec => {
      const items = CBB.listModules(sec.id);
      const body = items.length
        ? items.map(m => `<button type="button" data-id="${m.id}" class="${m.id === activeId ? "on" : ""}"><span class="ico">${m.icon || ""}</span>${m.label}</button>`).join("")
        : `<div class="nav-empty">Waiting for a module…</div>`;
      return `<div class="nav-sec" data-section="${sec.id}"><h3>${sec.label}</h3>${body}</div>`;
    }).join("");
    nav.innerHTML = html;
    nav.querySelectorAll("button[data-id]").forEach(btn => {
      btn.addEventListener("click", () => show(btn.getAttribute("data-id")));
    });
  }

  function show(id) {
    const mod = CBB.getModule(id) || CBB.getModule("book-wizard") || CBB.listModules("start")[0] || CBB.listModules("create")[0] || CBB.listModules()[0];
    if (!mod) return;
    if (currentMod && currentMod.destroy && currentMod.id !== mod.id) {
      try { currentMod.destroy(); } catch (e) { console.warn(e); }
    }
    activeId = mod.id;
    currentMod = mod;
    const ws = $("workspace");
    ws.innerHTML = "";
    refreshNav();
    updateChrome();
    try { mod.render(ws, project, apiFor(mod)); }
    catch (e) {
      console.error(e);
      ws.innerHTML = `<div class="card"><p>This view could not load. ${e.message || e}</p></div>`;
    }
  }

  function adopt(next, msg) {
    if (currentMod && currentMod.destroy) {
      try { currentMod.destroy(); } catch (e) {}
    }
    currentMod = null;
    project = next;
    CBB.S = project;
    CBB.Project.saveLocal(project);
    show(activeId);
    if (msg) toast(msg);
  }

  async function boot() {
    const saved = (CBB.Project.loadAny && await CBB.Project.loadAny()) || CBB.Project.loadLocal();
    project = saved || CBB.Project.defaults();
    CBB.S = project;
    $("projName").addEventListener("input", e => {
      project.name = e.target.value.slice(0, 120);
      scheduleSave();
      updateChrome();
    });
    $("newProj").addEventListener("click", () => {
      if (CBB.Builder.pageCount(project.sections) && !confirm("Start a new book? The current one stays in a JSON file only if you already saved it.")) return;
      adopt(CBB.Project.defaults(), "New book started.");
    });
    $("saveJson").addEventListener("click", () => {
      if (CBB.Save && CBB.Save.book) { CBB.Save.book(); return; }
      CBB.Project.saveLocal(project);
      CBB.Project.downloadJSON(project);
      toast("Project JSON saved.");
    });
    $("openJson").addEventListener("change", ev => {
      const file = ev.target.files && ev.target.files[0];
      ev.target.value = "";
      if (!file) return;
      file.text().then(t => {
        adopt(CBB.Project.fromJSON(t), "Opened " + file.name);
      }).catch(() => toast("That file is not a readable book project."));
    });
    $("exportPdf").addEventListener("click", async () => {
      $("exportPdf").disabled = true;
      toast("Building the PDF…");
      try {
        const r = await CBB.Export.exportPdf(project);
        try { const w = CBB.Project.moduleData(project, "book-wizard"); w.exportedInterior = true; } catch (e) {}
        toast("Saved " + r.name);
      } catch (e) { toast(e.message || "Could not export the PDF."); }
      updateChrome();
    });
    CBB.refreshNav = refreshNav;
    CBB.show = show;
    CBB.toast = toast;
    CBB.getProject = () => project;
    refreshNav();
    CBB.loadModuleScripts(() => show(activeId));
  }

  window.__bookBuilder = {
    get state() { return project; },
    get project() { return project; },
    metrics() {
      const trim = CBB.KDP.trimById(project.trimId);
      const pages = CBB.Builder.pageCount(project.sections);
      return {
        trim, pages,
        sheet: CBB.KDP.sheetSize(trim, project.bleed),
        inside: CBB.KDP.insideMargin(pages || 24),
        outer: CBB.KDP.outsideMargin(project.bleed),
        cover: CBB.KDP.coverSize(trim, pages, project.paper)
      };
    }
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
