/* IndexedDB blob store for the colouring module (original images), with a memory fallback. */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  const DB = "cbb-colouring", STORE = "images";
  let dbp = null; const mem = new Map();
  function open() {
    if (dbp) return dbp;
    dbp = new Promise((res) => {
      try {
        const rq = indexedDB.open(DB, 1);
        rq.onupgradeneeded = () => rq.result.createObjectStore(STORE);
        rq.onsuccess = () => res(rq.result); rq.onerror = () => res(null); rq.onblocked = () => res(null);
      } catch (e) { res(null); }
    });
    return dbp;
  }
  async function tx(mode, fn) {
    const db = await open(); if (!db) return null;
    return new Promise((res) => { try { const t = db.transaction(STORE, mode), r = fn(t.objectStore(STORE)); t.oncomplete = () => res(r && "result" in r ? r.result : true); t.onerror = () => res(null); } catch (e) { res(null); } });
  }
  async function put(id, blob) { mem.set(id, blob); await tx("readwrite", s => s.put(blob, id)); }
  async function get(id) { if (mem.has(id)) return mem.get(id); const b = await tx("readonly", s => s.get(id)); if (b) mem.set(id, b); return b || null; }
  async function del(id) { mem.delete(id); await tx("readwrite", s => s.delete(id)); }
  CBB.ColouringStore = { put, get, del };
})();
