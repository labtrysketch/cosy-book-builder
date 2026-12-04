/* Page corners: saved flip-book frame sets (IndexedDB, with a memory fallback). Kept apart from any one book so she can reuse a set in every book. */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  const DB = "cbb-corners", STORE = "sets"; let dbp = null; const mem = new Map();
  function open() {
    if (dbp) return dbp;
    dbp = new Promise(res => { try { const rq = indexedDB.open(DB, 1); rq.onupgradeneeded = () => rq.result.createObjectStore(STORE, { keyPath: "id" }); rq.onsuccess = () => res(rq.result); rq.onerror = () => res(null); rq.onblocked = () => res(null); } catch (e) { res(null); } });
    return dbp;
  }
  async function tx(mode, fn) { const db = await open(); if (!db) return undefined; return new Promise(res => { try { const t = db.transaction(STORE, mode), r = fn(t.objectStore(STORE)); t.oncomplete = () => res(r && "result" in r ? r.result : true); t.onerror = () => res(undefined); t.onabort = () => res(undefined); } catch (e) { res(undefined); } }); }
  async function list() { const r = await tx("readonly", s => s.getAll()); const arr = Array.isArray(r) ? r : [...mem.values()]; return arr.sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0)); }
  async function save(set) { mem.set(set.id, set); await tx("readwrite", s => s.put(set)); return set; }
  async function remove(id) { mem.delete(id); await tx("readwrite", s => s.delete(id)); }
  CBB.CornersStore = { list, save, remove };
})();
