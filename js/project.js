/* Project model, localStorage autosave, and JSON export/import. */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  const KEY = "cbb.doc.v1";

  function defaults() {
    return {
      version: 1,
      name: "Untitled book",
      trimId: "8x10",
      bleed: false,
      paper: "white",
      sections: [],
      preview: 0,
      guides: true,
      data: {},
      updatedAt: Date.now()
    };
  }

  function normalize(raw) {
    const d = defaults();
    if (!raw || typeof raw !== "object") return d;
    d.name = String(raw.name || d.name).slice(0, 120);
    d.trimId = (CBB.KDP && CBB.KDP.trimById(raw.trimId).id) || d.trimId;
    d.bleed = !!raw.bleed;
    d.paper = raw.paper === "cream" ? "cream" : "white";
    d.guides = raw.guides !== false;
    d.preview = Math.max(0, raw.preview | 0);
    d.data = (raw.data && typeof raw.data === "object") ? raw.data : {};
    d.sections = Array.isArray(raw.sections) ? raw.sections.map(s => ({
      id: String(s.id || CBB.Builder.newSection("blank", 1).id),
      type: String(s.type || "lined"),
      variant: s.variant ? String(s.variant) : "",
      count: Math.max(1, Math.min(828, s.count | 0 || 1)),
      spacing: Number(s.spacing) > 0 ? Number(s.spacing) : 0.35,
      color: s.color || "#8A96B0",
      image: s.image || null,
      imageName: s.imageName || "",
      opts: (s.opts && typeof s.opts === "object") ? s.opts : {}
    })) : [];
    d.updatedAt = raw.updatedAt || Date.now();
    d.version = 1;
    return d;
  }

  function moduleData(project, id, value) {
    if (!project.data) project.data = {};
    if (arguments.length > 2) {
      project.data[id] = value;
      return value;
    }
    if (project.data[id] == null) project.data[id] = {};
    return project.data[id];
  }

  const IDB_NAME = "cosy-book-builder";
  const IDB_STORE = "project";

  function idbOpen() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(IDB_STORE)) req.result.createObjectStore(IDB_STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function idbSave(project) {
    try {
      const db = await idbOpen();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, "readwrite");
        tx.objectStore(IDB_STORE).put(project, "current");
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      return true;
    } catch (e) { return false; }
  }

  async function idbLoad() {
    try {
      const db = await idbOpen();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, "readonly");
        const req = tx.objectStore(IDB_STORE).get("current");
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    } catch (e) { return null; }
  }

  function saveLocal(project) {
    project.updatedAt = Date.now();
    idbSave(project);
    try { localStorage.setItem(KEY, JSON.stringify(project)); return true; }
    catch (e) { return false; }
  }

  function loadLocal() {
    try {
      const t = localStorage.getItem(KEY);
      if (!t) return null;
      return normalize(JSON.parse(t));
    } catch (e) { return null; }
  }

  async function loadAny() {
    const fromIdb = await idbLoad();
    const fromLocal = (() => {
      try {
        const t = localStorage.getItem(KEY);
        return t ? JSON.parse(t) : null;
      } catch (e) { return null; }
    })();
    const idbTime = fromIdb && fromIdb.updatedAt ? fromIdb.updatedAt : 0;
    const localTime = fromLocal && fromLocal.updatedAt ? fromLocal.updatedAt : 0;
    if (fromLocal && localTime >= idbTime) return normalize(fromLocal);
    if (fromIdb) return normalize(fromIdb);
    return loadLocal();
  }

  function clearLocal() { try { localStorage.removeItem(KEY); } catch (e) {} }

  function toJSON(project) {
    return JSON.stringify(project, null, 2);
  }

  function fromJSON(text) {
    const raw = typeof text === "string" ? JSON.parse(text) : text;
    return normalize(raw);
  }

  function downloadJSON(project) {
    const blob = new Blob([toJSON(project)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    const slug = (project.name || "book").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "book";
    a.download = slug + ".cbb.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  CBB.Project = { KEY, defaults, normalize, moduleData, saveLocal, loadLocal, loadAny, idbSave, clearLocal, toJSON, fromJSON, downloadJSON };
})();
