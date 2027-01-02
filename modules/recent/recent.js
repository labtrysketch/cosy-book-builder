/* Cosy Book Builder: Recent books + book codes, File/Edit/View menu bar, optional Mac working folder.
   Own module. Does not change how a book code generates puzzles. Autosave in this browser stays as it was;
   when a working folder is chosen, autosave also writes a .cbb.json copy into that folder. */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  const LS_KEY = "cbb.recent.v1";
  const IDB_NAME = "cbb-recent";
  const IDB_STORE = "kv";
  const FOLDER_OK = typeof window.showDirectoryPicker === "function";
  let entries = [];
  let folder = null;
  let folderName = "";
  let folderReady = false;
  let syncState = "local";
  let menu = null;
  let folderTimer = 0;
  let lastSeed = "";

  const css = document.createElement("link");
  css.rel = "stylesheet";
  css.href = "modules/menubar/menubar.css";
  document.head.appendChild(css);
  const css2 = document.createElement("link");
  css2.rel = "stylesheet";
  css2.href = "modules/recent/recent.css";
  document.head.appendChild(css2);

  function toast(msg) { if (CBB.toast) CBB.toast(msg); }
  function project() { return CBB.getProject ? CBB.getProject() : null; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function now() { return Date.now(); }
  function uid() { return "r" + now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function slug(name) {
    return String(name || "book").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "book";
  }
  function fmtWhen(t) {
    try { return new Date(t).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }); }
    catch (e) { return ""; }
  }

  /* ---------- IndexedDB (folder handle + large snapshots) ---------- */
  function idbOpen() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(IDB_STORE)) req.result.createObjectStore(IDB_STORE); };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  async function idbGet(key) {
    try {
      const db = await idbOpen();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, "readonly");
        const req = tx.objectStore(IDB_STORE).get(key);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    } catch (e) { return null; }
  }
  async function idbSet(key, val) {
    try {
      const db = await idbOpen();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, "readwrite");
        tx.objectStore(IDB_STORE).put(val, key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      return true;
    } catch (e) { return false; }
  }

  /* ---------- local cache ---------- */
  function loadLocal() {
    try {
      const raw = JSON.parse(localStorage.getItem(LS_KEY) || "null");
      if (raw && Array.isArray(raw.entries)) entries = raw.entries;
    } catch (e) { entries = []; }
  }
  function saveLocal() {
    try { localStorage.setItem(LS_KEY, JSON.stringify({ version: 1, savedAt: now(), entries })); return true; }
    catch (e) { return false; }
  }
  function visible() {
    return entries.filter(e => e && !e.deleted).sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
  }

  /* ---------- server sync (optional) ---------- */
  async function pullServer() {
    try {
      const r = await fetch("/api/recent", { cache: "no-store" });
      if (!r.ok) return;
      const data = await r.json();
      if (!data.configured) { syncState = "needs-setup"; return; }
      syncState = "synced";
      entries = merge(entries, data.entries || []);
      saveLocal();
    } catch (e) { if (syncState !== "needs-setup") syncState = "local"; }
  }
  async function pushServer() {
    saveLocal();
    try {
      const r = await fetch("/api/recent", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ entries }) });
      if (!r.ok) return;
      const data = await r.json();
      if (!data.configured) { syncState = "needs-setup"; return; }
      syncState = "synced";
      if (Array.isArray(data.entries)) { entries = merge(entries, data.entries); saveLocal(); }
    } catch (e) { /* keep local copy */ }
  }
  function merge(a, b) {
    const map = new Map();
    [...(a || []), ...(b || [])].forEach(raw => {
      if (!raw || !raw.id) return;
      const prev = map.get(raw.id);
      if (!prev) { map.set(raw.id, raw); return; }
      const newer = (raw.updatedAt || 0) >= (prev.updatedAt || 0) ? raw : prev;
      const older = newer === raw ? prev : raw;
      map.set(raw.id, Object.assign({}, older, newer, {
        createdAt: Math.min(prev.createdAt || now(), raw.createdAt || now()),
        deleted: !!(prev.deleted || raw.deleted)
      }));
    });
    return [...map.values()];
  }

  /* ---------- book helpers ---------- */
  function puzzleCfg(p) {
    p = p || project();
    return p && p.data && p.data.puzzles && p.data.puzzles.cfg ? p.data.puzzles.cfg : null;
  }
  function liveCfg() {
    try { return window.CBBP && CBBP.ui && CBBP.ui.live && CBBP.ui.live.cfg; } catch (e) { return null; }
  }
  function bookCode(p) {
    if (CBB.Save && CBB.Save.codeOf) return CBB.Save.codeOf(p) || "";
    const live = liveCfg();
    if (live && live.seed && !/\|preview/.test(live.seed)) return String(live.seed);
    const cfg = puzzleCfg(p);
    return cfg && cfg.seed ? String(cfg.seed) : "";
  }
  function puzzleTypes(cfg) {
    if (!cfg || !Array.isArray(cfg.sets)) return [];
    return cfg.sets.map(s => s.type).filter(Boolean);
  }
  function bookType(p) {
    const kind = CBB.Save && CBB.Save.kindOf ? CBB.Save.kindOf(p) : "";
    if (kind === "planner") return "Planner";
    if (kind === "colouring") return "Colouring book";
    if (kind === "svgbook") return "SVG artboard book";
    if (kind === "lined") return "Journal or notebook";
    if (kind === "tangent") return "Tangent template book";
    const cfg = puzzleCfg(p) || liveCfg();
    if (cfg) {
      const types = puzzleTypes(cfg);
      return types.length ? ("Puzzle book · " + types.join(", ")) : "Puzzle book";
    }
    if (p && p.data && p.data.planner) return "Planner";
    if (p && p.sections && p.sections.length) return "Interior book";
    return "Book";
  }
  function settingsOf(p) {
    const cfg = clone(liveCfg() || puzzleCfg(p) || {});
    if (cfg.seed && /\|preview/.test(cfg.seed)) cfg.seed = String(cfg.seed).split("|preview")[0];
    return {
      trimId: (cfg && cfg.trimId) || (p && p.trimId) || "",
      bleed: !!(cfg && cfg.bleed) || !!(p && p.bleed),
      title: (cfg && cfg.title) || (p && p.name) || "",
      seed: (cfg && cfg.seed) || "",
      sets: cfg && cfg.sets ? cfg.sets.map(s => ({ type: s.type, count: s.count, plan: s.plan, perPage: s.perPage, solPerPage: s.solPerPage, params: s.params, exact: s.exact })) : [],
      gridScale: cfg.gridScale, notesArea: cfg.notesArea, howToText: cfg.howToText, howToEdited: cfg.howToEdited, howToTypes: cfg.howToTypes, answerKey: cfg.answerKey,
      fontSet: cfg.fontSet, palette: cfg.palette, outer: cfg.outer, gutterExtra: cfg.gutterExtra
    };
  }
  function fingerprint(p) {
    if (CBB.Save && CBB.Save.describe) return CBB.Save.describe(p).fingerprint;
    const s = settingsOf(p);
    return [s.seed, s.trimId, s.title, JSON.stringify(s.sets)].join("|");
  }
  function hasWork(p) {
    p = p || project();
    if (!p) return false;
    if (p.sections && p.sections.length) return true;
    if (p.name && p.name !== "Untitled book") return true;
    if (puzzleCfg(p)) return true;
    const d = p.data || {};
    return !!(d.cover || d["cover-designer"] || d.planner || d.listing || d.flipbook);
  }
  function currentViewId() {
    const on = document.querySelector("#sideNav button.on");
    return (on && on.getAttribute("data-id")) || "book-wizard";
  }
  function applyProject(next, msg, viewId) {
    const p = project();
    if (!p || !CBB.Project) return;
    const n = CBB.Project.normalize(next);
    Object.keys(n).forEach(k => { p[k] = n[k]; });
    CBB.S = p;
    CBB.Project.saveLocal(p);
    if (CBB.show) CBB.show(viewId || currentViewId());
    if (msg) toast(msg);
  }

  function snapshotProject() {
    const p = project();
    if (!p) return null;
    try { return clone(p); } catch (e) { return null; }
  }

  function record(reason) {
    const p = project();
    if (!p) return null;
    const cfg = liveCfg() || puzzleCfg(p);
    const code = bookCode(p);
    const kind = CBB.Save && CBB.Save.kindOf ? CBB.Save.kindOf(p) : "puzzles";
    if (kind === "puzzles" && cfg && cfg.seed && /\|preview/.test(String(cfg.seed))) return null;
    if (!code && !hasWork(p) && reason !== "save") return null;
    const fp = fingerprint(p);
    let hit = entries.find(e => !e.deleted && e.fingerprint === fp);
    const saved = CBB.Save && CBB.Save.describe ? CBB.Save.describe(p) : null;
    const title = (saved && saved.title) || (cfg && cfg.title) || p.name || "Untitled book";
    const snap = snapshotProject();
    if (hit) {
      hit.updatedAt = now();
      hit.title = title;
      hit.code = code;
      hit.kind = (saved && saved.kind) || hit.kind || "";
      hit.bookType = bookType(p);
      hit.puzzleTypes = puzzleTypes(cfg);
      hit.settings = settingsOf(p);
      hit.project = snap;
      if (saved && saved.filename) hit.fileName = saved.filename;
      hit.reason = reason || hit.reason;
    } else {
      hit = {
        id: uid(),
        createdAt: now(),
        updatedAt: now(),
        title,
        nickname: "",
        note: "",
        code,
        kind: (saved && saved.kind) || "",
        bookType: bookType(p),
        puzzleTypes: puzzleTypes(cfg),
        settings: settingsOf(p),
        fingerprint: fp,
        fileName: (saved && saved.filename) || (slug(title) + ".cbb.json"),
        project: snap,
        reason: reason || "used"
      };
      entries.push(hit);
    }
    saveLocal();
    pushServer();
    scheduleFolderSave();
    return hit;
  }

  /* ---------- working folder (Chrome / Edge) ---------- */
  async function perm(handle, mode) {
    if (!handle || !handle.queryPermission) return "denied";
    const q = await handle.queryPermission({ mode: mode || "readwrite" });
    if (q === "granted") return q;
    if (handle.requestPermission) return handle.requestPermission({ mode: mode || "readwrite" });
    return q;
  }
  async function restoreFolder() {
    const h = await idbGet("folder");
    const name = await idbGet("folderName");
    if (!h) return;
    folder = h;
    folderName = name || h.name || "working folder";
    try {
      const q = h.queryPermission ? await h.queryPermission({ mode: "readwrite" }) : "prompt";
      folderReady = q === "granted";
    } catch (e) { folderReady = false; }
    noteFolder();
  }
  function noteFolder() {
    let el = document.getElementById("cbbFolderNote");
    if (!folder) { if (el) el.remove(); return; }
    if (!el) {
      el = document.createElement("div");
      el.id = "cbbFolderNote";
      el.className = "cbb-folder-note";
      const main = document.querySelector(".main");
      if (main) main.insertBefore(el, main.firstChild);
    }
    if (!FOLDER_OK) {
      el.textContent = "The working-folder feature needs Chrome or Edge. Safari and Firefox keep using Save JSON and Open JSON.";
      return;
    }
    el.textContent = folderReady
      ? ("Working folder: " + folderName + ". Autosave also writes a .cbb.json copy there.")
      : ("Working folder “" + folderName + "” is remembered. Click here to allow access again.");
    el.style.cursor = folderReady ? "default" : "pointer";
    el.onclick = folderReady ? null : () => reconnectFolder();
  }
  async function chooseFolder() {
    if (!FOLDER_OK) {
      toast("Choosing a working folder needs Chrome or Edge. Safari and Firefox still use Save JSON and Open JSON.");
      noteFolder();
      const el = document.getElementById("cbbFolderNote") || document.createElement("div");
      el.id = "cbbFolderNote";
      el.className = "cbb-folder-note";
      el.textContent = "The working-folder feature needs Chrome or Edge. This browser keeps the usual download and file-picker flow.";
      const main = document.querySelector(".main");
      if (main && !document.getElementById("cbbFolderNote")) main.insertBefore(el, main.firstChild);
      return;
    }
    try {
      const h = await window.showDirectoryPicker({ mode: "readwrite" });
      folder = h;
      folderName = h.name || "working folder";
      folderReady = true;
      await idbSet("folder", h);
      await idbSet("folderName", folderName);
      noteFolder();
      await writeFolderNow();
      toast("Books will save into “" + folderName + "”.");
    } catch (e) {
      if (e && e.name === "AbortError") return;
      toast("Could not use that folder.");
    }
  }
  async function reconnectFolder() {
    if (!folder) return chooseFolder();
    try {
      const q = await perm(folder, "readwrite");
      folderReady = q === "granted";
      noteFolder();
      if (folderReady) { await writeFolderNow(); toast("Working folder reconnected."); }
    } catch (e) { toast("Please choose the working folder again."); }
  }
  async function writeFolderNow() {
    if (!folder || !folderReady) return;
    const p = project();
    if (!p || !CBB.Project) return;
    const name = slug(p.name) + ".cbb.json";
    try {
      const fh = await folder.getFileHandle(name, { create: true });
      const w = await fh.createWritable();
      await w.write(CBB.Project.toJSON(p));
      await w.close();
      const rec = visible()[0];
      if (rec) rec.fileName = name;
      saveLocal();
    } catch (e) { console.warn("folder save", e); }
  }
  function scheduleFolderSave() {
    if (!folder || !folderReady) return;
    clearTimeout(folderTimer);
    folderTimer = setTimeout(() => { writeFolderNow(); }, 700);
  }
  async function listFolderBooks() {
    if (!folder) return [];
    if (!folderReady) await reconnectFolder();
    if (!folderReady) return [];
    const out = [];
    for await (const [name, handle] of folder.entries()) {
      if (handle.kind === "file" && /\.(cbb\.)?json$/i.test(name)) out.push({ name, handle });
    }
    return out.sort((a, b) => a.name.localeCompare(b.name));
  }

  /* ---------- file actions ---------- */
  function downloadJSON() {
    if (CBB.Save && CBB.Save.book) return CBB.Save.book();
    const p = project();
    if (!p || !CBB.Project) return;
    CBB.Project.saveLocal(p);
    CBB.Project.downloadJSON(p);
    record("save");
    toast("Project JSON saved.");
  }
  async function saveAs() {
    const p = project();
    if (!p) return;
    record("save");
    if (folder && FOLDER_OK) {
      if (!folderReady) await reconnectFolder();
      if (folderReady) {
        const suggested = slug(p.name) + ".cbb.json";
        try {
          if (window.showSaveFilePicker) {
            const fh = await window.showSaveFilePicker({
              suggestedName: suggested,
              types: [{ description: "Cosy Book Builder book", accept: { "application/json": [".cbb.json", ".json"] } }]
            });
            const w = await fh.createWritable();
            await w.write(CBB.Project.toJSON(p));
            await w.close();
            toast("Saved " + fh.name);
            return;
          }
        } catch (e) { if (e && e.name === "AbortError") return; }
        await writeFolderNow();
        toast("Saved into " + folderName);
        return;
      }
    }
    downloadJSON();
  }
  function saveNow() {
    const p = project();
    if (!p) return;
    if (CBB.Save && CBB.Save.book) {
      const done = CBB.Save.book();
      if (folder && folderReady) writeFolderNow();
      return done;
    }
    CBB.Project.saveLocal(p);
    record("save");
    if (folder && folderReady) writeFolderNow().then(() => toast("Saved."));
    else { CBB.Project.downloadJSON(p); toast("Project JSON saved."); }
  }
  function pickFile(accept) {
    return new Promise(resolve => {
      const i = document.createElement("input");
      i.type = "file";
      i.accept = accept;
      i.hidden = true;
      i.onchange = () => { const f = i.files && i.files[0]; i.remove(); resolve(f || null); };
      document.body.appendChild(i);
      i.click();
    });
  }
  async function openBookFile(file) {
    if (!file) return;
    try {
      const text = await file.text();
      const raw = JSON.parse(text);
      if (raw && raw.kind === "cbb-recent") { importRecent(raw); return; }
      if (hasWork() && !confirm("Open this book? The current book stays in Recent, and in a JSON file if you already saved it.")) return;
      record("before-open");
      const opened = CBB.Project.normalize(raw);
      const view = (CBB.Save && CBB.Save.viewForProject && CBB.Save.viewForProject(opened)) || (puzzleCfg(opened) ? "puzzles" : currentViewId());
      applyProject(raw, "Opened " + file.name, view);
      record("open");
    } catch (e) { toast("That file is not a readable book project."); }
  }
  async function openBook() {
    if (folder && FOLDER_OK) {
      const files = await listFolderBooks();
      if (files.length) { showFolderOpen(files); return; }
    }
    if (FOLDER_OK && window.showOpenFilePicker) {
      try {
        const [h] = await window.showOpenFilePicker({
          types: [{ description: "Cosy book", accept: { "application/json": [".json", ".cbb.json"] } }]
        });
        return openBookFile(await h.getFile());
      } catch (e) { if (e && e.name === "AbortError") return; }
    }
    const existing = document.getElementById("openJson");
    if (existing) existing.click();
    else openBookFile(await pickFile(".json,.cbb.json,application/json"));
  }
  function newDocument() {
    if (hasWork() && !confirm("Start a new book?\n\nThe current book is kept in Recent. Save As first if you also want a file.")) return;
    record("before-new");
    applyProject(CBB.Project.defaults(), "New book started.", "book-wizard");
  }
  async function importFile() {
    const file = await pickFile(".json,.cbb.json,application/json,image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp,.pdf,application/pdf");
    if (!file) return;
    const name = file.name || "";
    if (/\.pdf$/i.test(name) || file.type === "application/pdf" || /^image\//.test(file.type || "")) {
      if (/^image\//.test(file.type || "") && typeof CBB.openCoverDesigner === "function") {
        const api = { moduleData: id => CBB.Project.moduleData(project(), id), changed() { CBB.Project.saveLocal(project()); }, navigate(id) { CBB.show(id); }, toast, Builder: CBB.Builder };
        CBB.openCoverDesigner(project(), api, file);
        toast("Cover image imported.");
        return;
      }
      if (CBB.Import && CBB.Import.filesToPages) {
        try {
          toast("Importing pages…");
          const pages = await CBB.Import.filesToPages([file]);
          const secs = CBB.Import.toSections(pages);
          project().sections = (project().sections || []).concat(secs);
          CBB.Project.saveLocal(project());
          if (CBB.show) CBB.show("interior");
          toast("Imported " + secs.length + " page" + (secs.length === 1 ? "" : "s") + ".");
        } catch (e) { toast(e.message || "Could not import that file."); }
        return;
      }
    }
    try {
      const raw = JSON.parse(await file.text());
      if (raw && (raw.kind === "cbb-recent" || Array.isArray(raw.entries))) { importRecent(raw); return; }
      await openBookFile(file);
    } catch (e) { toast("Import a saved book, a Recent backup, a cover image, or PDF/PNG pages."); }
  }

  function importRecent(raw) {
    const list = Array.isArray(raw) ? raw : (raw.entries || []);
    entries = merge(entries, list);
    saveLocal();
    pushServer();
    toast("Recent list imported.");
    showRecent();
  }
  function exportRecent() {
    const blob = new Blob([JSON.stringify({ kind: "cbb-recent", version: 1, savedAt: now(), entries: visible() }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "cosy-book-recent.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast("Recent history exported.");
  }

  async function openRecentEntry(entry) {
    if (!entry) return;
    if (hasWork() && !confirm("Open “" + (entry.nickname || entry.title || "this book") + "”? The current book stays in Recent.")) return;
    record("before-open");
    if (entry.fileName && folder && folderReady) {
      try {
        const fh = await folder.getFileHandle(entry.fileName);
        const file = await fh.getFile();
        const raw = JSON.parse(await file.text());
        const view = (CBB.Save && CBB.Save.viewForProject && CBB.Save.viewForProject(raw)) || (entry.code ? "puzzles" : currentViewId());
        applyProject(raw, "Opened " + entry.fileName, view);
        record("recent");
        closePanel();
        return;
      } catch (e) { /* fall through to stored snapshot */ }
    }
    if (entry.project) {
      const view = (entry.kind && CBB.Save && CBB.Save.viewForProject && CBB.Save.viewForProject(entry.project)) || (entry.code ? "puzzles" : currentViewId());
      applyProject(entry.project, "Opened " + (entry.nickname || entry.title || "book"), view || currentViewId());
    } else if (entry.kind === "planner" && entry.project) {
      applyProject(entry.project, "Opened " + (entry.nickname || entry.title || "planner"), "planner");
    } else if (entry.settings && entry.settings.seed) {
      const p = project();
      const md = CBB.Project.moduleData(p, "puzzles");
      md.cfg = Object.assign({}, md.cfg || {}, entry.settings, { seed: entry.code || entry.settings.seed, title: entry.title, sets: entry.settings.sets });
      if (entry.settings.trimId) p.trimId = entry.settings.trimId;
      CBB.Project.saveLocal(p);
      if (CBB.show) CBB.show("puzzles");
      toast("Book code restored.");
    }
    record("recent");
    closePanel();
  }

  /* ---------- panels ---------- */
  function closePanel() {
    const el = document.getElementById("cbbRecentBack");
    if (el) el.remove();
  }
  function panel(title, bodyHtml) {
    closePanel();
    const back = document.createElement("div");
    back.id = "cbbRecentBack";
    back.className = "cbb-recent-back";
    back.innerHTML = `<div class="cbb-recent-panel" role="dialog" aria-label="${title}"><h3>${title}</h3>${bodyHtml}</div>`;
    back.addEventListener("click", e => { if (e.target === back) closePanel(); });
    document.body.appendChild(back);
    return back;
  }
  function showRecent() {
    const back = panel("Recent", `
      <p class="hint">Books and book codes you used most recently. Tap one to reload it and rebuild the same puzzles. History is never deleted unless you choose Delete.</p>
      <div class="cbb-recent-tools">
        <input type="search" id="cbbRecentQ" placeholder="Search title, code or type">
        <button type="button" class="ghost" id="cbbRecentExport">Export JSON</button>
        <button type="button" class="ghost" id="cbbRecentImport">Import JSON</button>
        <button type="button" class="ghost" id="cbbRecentClose">Close</button>
      </div>
      <p class="hint" id="cbbRecentSync"></p>
      <div class="cbb-recent-list" id="cbbRecentList"></div>`);
    const sync = back.querySelector("#cbbRecentSync");
    sync.textContent = syncState === "synced" ? "Saved on this device and in the app’s online store."
      : syncState === "needs-setup" ? "Saved on this device. Online store is not set up yet — Recent still works here, and you can Export JSON as a backup."
      : "Saved on this device.";
    const list = back.querySelector("#cbbRecentList");
    const draw = () => {
      const q = (back.querySelector("#cbbRecentQ").value || "").toLowerCase();
      const rows = visible().filter(e => !q || [e.title, e.nickname, e.code, e.bookType, e.note, (e.puzzleTypes || []).join(" ")].join(" ").toLowerCase().includes(q));
      if (!rows.length) { list.innerHTML = `<div class="cbb-recent-empty">No recent books yet. Make a puzzle preview or PDF, or use Save.</div>`; return; }
      list.innerHTML = rows.map(e => `<div class="cbb-recent-row" data-id="${e.id}">
        <div>
          <b>${escapeHtml(e.nickname || e.title || "Untitled book")}</b>
          <small>${escapeHtml(fmtWhen(e.updatedAt || e.createdAt))} · ${escapeHtml(e.bookType || "Book")}${e.code ? " · code " + escapeHtml(e.code) : ""}${e.fileName ? " · " + escapeHtml(e.fileName) : ""}</small>
          ${e.note ? `<small>${escapeHtml(e.note)}</small>` : ""}
        </div>
        <div class="cbb-recent-actions">
          ${e.code ? `<button type="button" class="tiny" data-act="copy">Copy code</button>` : ""}
          <button type="button" class="tiny" data-act="rename">Rename</button>
          <button type="button" class="tiny" data-act="note">Note</button>
          <button type="button" class="tiny danger" data-act="del">Delete</button>
        </div>
      </div>`).join("");
    };
    draw();
    back.querySelector("#cbbRecentQ").oninput = draw;
    back.querySelector("#cbbRecentExport").onclick = exportRecent;
    back.querySelector("#cbbRecentImport").onclick = async () => {
      const f = await pickFile(".json,application/json");
      if (!f) return;
      try { importRecent(JSON.parse(await f.text())); } catch (e) { toast("That file is not a Recent backup."); }
    };
    back.querySelector("#cbbRecentClose").onclick = closePanel;
    list.onclick = e => {
      const row = e.target.closest(".cbb-recent-row");
      if (!row) return;
      const entry = entries.find(x => x.id === row.dataset.id);
      const act = e.target.getAttribute("data-act");
      if (act === "copy") {
        e.stopPropagation();
        navigator.clipboard && navigator.clipboard.writeText(entry.code || "");
        toast("Copied " + entry.code);
        return;
      }
      if (act === "rename") {
        e.stopPropagation();
        const n = prompt("Name for this book", entry.nickname || entry.title || "");
        if (n != null) { entry.nickname = n.slice(0, 120); entry.updatedAt = now(); saveLocal(); pushServer(); draw(); }
        return;
      }
      if (act === "note") {
        e.stopPropagation();
        const n = prompt("Note", entry.note || "");
        if (n != null) { entry.note = n.slice(0, 400); entry.updatedAt = now(); saveLocal(); pushServer(); draw(); }
        return;
      }
      if (act === "del") {
        e.stopPropagation();
        if (!confirm("Delete this Recent entry? The book file on disk is not removed.")) return;
        entry.deleted = true;
        entry.updatedAt = now();
        saveLocal();
        pushServer();
        draw();
        return;
      }
      openRecentEntry(entry);
    };
  }
  function showFolderOpen(files) {
    const back = panel("Open from working folder", `
      <p class="hint">Book files in “${escapeHtml(folderName)}”. The usual Open JSON picker is still available from the sidebar.</p>
      <div class="cbb-recent-list">${files.map(f => `<div class="cbb-recent-row" data-name="${escapeHtml(f.name)}"><div><b>${escapeHtml(f.name)}</b></div></div>`).join("")}</div>
      <div class="btn-row"><button type="button" class="ghost" id="cbbFolderPick">Choose another file…</button><button type="button" class="ghost" id="cbbFolderClose">Close</button></div>`);
    back.querySelector("#cbbFolderClose").onclick = closePanel;
    back.querySelector("#cbbFolderPick").onclick = async () => {
      closePanel();
      const existing = document.getElementById("openJson");
      if (existing) existing.click();
    };
    back.querySelector(".cbb-recent-list").onclick = async e => {
      const row = e.target.closest("[data-name]");
      if (!row) return;
      const hit = files.find(f => f.name === row.dataset.name);
      if (!hit) return;
      closePanel();
      openBookFile(await hit.handle.getFile());
    };
  }
  function escapeHtml(s) {
    return String(s || "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }
  function help() {
    panel("Help", `
      <p>Use the menu bar like a desktop app. <b>File</b> holds New Document, Open or Load, Open Recent or Recent, Save, Save As, Import, and Choose working folder. In the studio view, Load and Recent are the same actions as Open and Open Recent.</p>
      <p><b>Recent</b> remembers book codes and settings so the same code rebuilds the same puzzles. Tap an entry to reload it.</p>
      <p>On a Mac, the working folder needs <b>Chrome or Edge</b>. Safari and Firefox keep Save JSON / Open JSON.</p>
      <p>The sidebar New, Save JSON and Open JSON buttons still work.</p>
      <div class="btn-row"><button type="button" class="ghost" id="cbbHelpClose">Close</button></div>`);
    document.getElementById("cbbHelpClose").onclick = closePanel;
  }

  /* ---------- menus ---------- */
  function coverDesigner() { return window.CBB && CBB.__coverDesigner; }
  function menus() {
    const fileMenu = { id: "file", label: "File", items: [
        { id: "new", label: "New Document", shortcut: "Mod+Alt+N", run: newDocument },
        { id: "open", label: () => document.body.classList.contains("cbb-studio") ? "Load…" : "Open…", shortcut: "Mod+O", run: openBook },
        { id: "recent", label: () => document.body.classList.contains("cbb-studio") ? "Recent" : "Open Recent…", run: showRecent },
        { sep: true },
        { id: "save", label: "Save", shortcut: "Mod+S", run: saveNow },
        { id: "saveas", label: "Save As…", shortcut: "Mod+Shift+S", run: saveAs },
        { id: "import", label: "Import…", run: importFile },
        { sep: true },
        { id: "folder", label: "Choose working folder…", run: chooseFolder },
        { id: "export-recent", label: "Export Recent history…", run: exportRecent },
        { note: () => FOLDER_OK ? (folder ? ("Folder: " + folderName) : "No working folder yet") : "Working folder needs Chrome or Edge" }
      ]};
    if (CBB.Home && CBB.Home.menus) return CBB.Home.menus(fileMenu);
    return [
      { id: "file", label: "File", items: [
        { id: "new", label: "New Document", shortcut: "Mod+Alt+N", run: newDocument },
        { id: "open", label: () => document.body.classList.contains("cbb-studio") ? "Load…" : "Open…", shortcut: "Mod+O", run: openBook },
        { id: "recent", label: () => document.body.classList.contains("cbb-studio") ? "Recent" : "Open Recent…", run: showRecent },
        { sep: true },
        { id: "save", label: "Save", shortcut: "Mod+S", run: saveNow },
        { id: "saveas", label: "Save As…", shortcut: "Mod+Shift+S", run: saveAs },
        { id: "import", label: "Import…", run: importFile },
        { sep: true },
        { id: "folder", label: "Choose working folder…", run: chooseFolder },
        { id: "export-recent", label: "Export Recent history…", run: exportRecent },
        { note: () => FOLDER_OK ? (folder ? ("Folder: " + folderName) : "No working folder yet") : "Working folder needs Chrome or Edge" }
      ]},
      { id: "edit", label: "Edit", items: [
        { id: "undo", label: "Undo", shortcut: "Mod+Z", enabled: () => !!coverDesigner(), run: () => { const d = coverDesigner(); if (d && d.undo) d.undo(); } },
        { id: "redo", label: "Redo", shortcut: "Mod+Shift+Z", enabled: () => !!coverDesigner(), run: () => { const d = coverDesigner(); if (d && d.redo) d.redo(); } },
        { note: "Undo and Redo work in the Cover Designer." }
      ]},
      { id: "view", label: "View", items: [
        { id: "studio", label: "Studio view", run: () => { try { localStorage.setItem("cbb.studio.classic", "0"); } catch (e) {} CBB.show("studio"); } },
        { id: "classic", label: "Classic view", run: () => { try { localStorage.setItem("cbb.studio.classic", "1"); } catch (e) {} CBB.show("book-wizard"); } },
        { id: "wizard", label: "Book Wizard", run: () => CBB.show("book-wizard") },
        { id: "interior", label: "Interior", run: () => CBB.show("interior") },
        { id: "cover", label: "Cover template", run: () => CBB.show("cover-template") },
        { id: "puzzles", label: "Puzzle Creator", run: () => CBB.show("puzzles") },
        { id: "recentv", label: "Recent books", run: showRecent }
      ]},
      { id: "puzzles", label: "Puzzles", items: [
        { id: "openpz", label: "Puzzle Creator", run: () => CBB.show("puzzles") },
        { id: "newcode", label: "New random puzzles", run: () => {
          CBB.show("puzzles");
          setTimeout(() => { const b = document.getElementById("pz_shuffleSeed"); if (b) b.click(); record("new-code"); }, 400);
        }},
        { id: "makepdf", label: "Make interior PDF", run: () => {
          CBB.show("puzzles");
          setTimeout(() => { const b = document.getElementById("pz_makePdf"); if (b) b.click(); }, 400);
        }},
        { id: "recentpz", label: "Open Recent…", run: showRecent }
      ]},
      { id: "coverm", label: "Cover", items: [
        { id: "designer", label: "Cover Designer", run: () => CBB.show("cover-designer") },
        { id: "template", label: "Cover template", run: () => CBB.show("cover-template") },
        { id: "cundo", label: "Undo", enabled: () => !!coverDesigner(), run: () => { const d = coverDesigner(); if (d && d.undo) d.undo(); } },
        { id: "credo", label: "Redo", enabled: () => !!coverDesigner(), run: () => { const d = coverDesigner(); if (d && d.redo) d.redo(); } }
      ]},
      { id: "help", label: "Help", items: [
        { id: "help", label: "How Recent and the working folder work", run: help },
        { id: "live", label: "Open the live app", run: () => window.open("https://cosy-book-builder.vercel.app", "_blank") }
      ]}
    ];
  }

  function mountMenu() {
    if (!window.CosyMenuBar) return;
    const main = document.querySelector(".main");
    if (!main || document.querySelector(".cmb")) return;
    menu = CosyMenuBar.mount({ target: main, prepend: true, menus: menus(), phoneLabel: "Menu ▾" });
  }

  function hookShell() {
    const saveBtn = document.getElementById("saveJson");
    if (saveBtn) saveBtn.addEventListener("click", () => record("save"));
    const newBtn = document.getElementById("newProj");
    if (newBtn) newBtn.addEventListener("click", () => record("before-new"), true);
    const open = document.getElementById("openJson");
    if (open) open.addEventListener("change", () => setTimeout(() => record("open"), 300));
    const pdf = document.getElementById("exportPdf");
    if (pdf) pdf.addEventListener("click", () => record("pdf"));
    if (CBB.Project && CBB.Project.saveLocal) {
      const orig = CBB.Project.saveLocal;
      CBB.Project.saveLocal = function (p) {
        const ok = orig(p);
        scheduleFolderSave();
        return ok;
      };
    }
  }

  function hookPuzzles() {
    if (!(window.CBBP && CBBP.ui && CBBP.ui.mount) || CBBP.ui._recentHooked) return;
    CBBP.ui._recentHooked = true;
    const orig = CBBP.ui.mount;
    CBBP.ui.mount = function (container, ctx) {
      orig(container, ctx);
      const root = container.querySelector(".pz") || container;
      const seed = root.querySelector("#pz_cSeed");
      const shuffle = root.querySelector("#pz_shuffleSeed");
      const make = root.querySelector("#pz_makePdf");
      const row = root.querySelector(".pz-seedrow");
      if (row && !row.querySelector(".pz-recent-link")) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "pz-btn pz-ghost pz-recent-link";
        b.textContent = "Recent books & codes";
        b.onclick = showRecent;
        row.appendChild(b);
      }
      if (seed) {
        lastSeed = seed.value;
        seed.addEventListener("change", () => record("code"));
      }
      if (shuffle) shuffle.addEventListener("click", () => setTimeout(() => record("new-code"), 0));
      if (make) make.addEventListener("click", () => record("pdf"));
      setTimeout(() => record("preview"), 800);
    };
  }

  async function boot() {
    loadLocal();
    hookShell();
    hookPuzzles();
    mountMenu();
    await restoreFolder();
    await pullServer();
    record("boot");
    if (!FOLDER_OK) {
      /* keep quiet until she asks for a folder */
    }
  }

  CBB.Recent = { record, show: showRecent, entries: () => visible(), chooseFolder, openRecentEntry };

  function wait() {
    if (window.CBB && CBB.getProject && CBB.show && window.CosyMenuBar) {
      hookPuzzles();
      boot();
      const t = setInterval(() => { hookPuzzles(); if (window.CBBP && CBBP.ui && CBBP.ui._recentHooked) clearInterval(t); }, 200);
      setTimeout(() => clearInterval(t), 15000);
      return;
    }
    setTimeout(wait, 40);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wait);
  else wait();
})();
