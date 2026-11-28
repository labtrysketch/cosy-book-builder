/* Image assets (kept out of undo history and localStorage), IndexedDB persistence, PNG/JPEG DPI tagging. */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  const DB = "cosy-cover-designer", STORE = "assets";
  const assets = new Map(); // id -> { id, name, blob, url, w, h }
  let seq = 0;

  function newId() { return "a" + Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 5); }
  function dims(blob) {
    return new Promise((res, rej) => {
      const u = URL.createObjectURL(blob), im = new Image();
      im.onload = () => { res({ w: im.naturalWidth, h: im.naturalHeight, url: u }); };
      im.onerror = () => { URL.revokeObjectURL(u); rej(new Error("That file isn't an image the browser can read.")); };
      im.src = u;
    });
  }
  async function add(blob, name, id) {
    const d = await dims(blob);
    const rec = { id: id || newId(), name: name || "image", blob, url: d.url, w: d.w, h: d.h };
    assets.set(rec.id, rec);
    persist(rec);
    return rec;
  }
  const get = id => assets.get(id) || null;

  function openDb() {
    return new Promise((res, rej) => {
      if (!window.indexedDB) return rej(new Error("no idb"));
      const rq = indexedDB.open(DB, 1);
      rq.onupgradeneeded = () => rq.result.createObjectStore(STORE, { keyPath: "id" });
      rq.onsuccess = () => res(rq.result);
      rq.onerror = () => rej(rq.error);
    });
  }
  async function persist(rec) {
    try { const db = await openDb(); db.transaction(STORE, "readwrite").objectStore(STORE).put({ id: rec.id, name: rec.name, blob: rec.blob }); } catch (e) { /* offline storage unavailable */ }
  }
  /* Load ids from IndexedDB into memory. Returns the ids that could not be found. */
  async function restore(ids) {
    const missing = [];
    let db = null;
    try { db = await openDb(); } catch (e) { return ids.slice(); }
    for (const id of ids) {
      if (assets.has(id)) continue;
      const row = await new Promise(res => { const rq = db.transaction(STORE).objectStore(STORE).get(id); rq.onsuccess = () => res(rq.result); rq.onerror = () => res(null); });
      if (!row) { missing.push(id); continue; }
      try { const d = await dims(row.blob); assets.set(id, { id, name: row.name, blob: row.blob, url: d.url, w: d.w, h: d.h }); } catch (e) { missing.push(id); }
    }
    return missing;
  }
  async function clearUnused(keep) {
    try {
      const db = await openDb(); const os = db.transaction(STORE, "readwrite").objectStore(STORE);
      os.getAllKeys().onsuccess = ev => ev.target.result.forEach(k => { if (!keep.has(k)) os.delete(k); });
    } catch (e) { /* ignore */ }
  }
  function blobToDataUrl(blob) { return new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(blob); }); }
  function dataUrlToBlob(u) {
    const [h, b] = u.split(","); const mime = (h.match(/:(.*?);/) || [])[1] || "image/png";
    const bin = atob(b), arr = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime });
  }

  /* ---- DPI metadata ---- */
  const crcTable = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(bytes) { let c = 0xFFFFFFFF; for (let i = 0; i < bytes.length; i++) c = crcTable[(c ^ bytes[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  async function tagPng(blob, dpi) {
    const buf = new Uint8Array(await blob.arrayBuffer());
    const ppm = Math.round(dpi / 0.0254);
    const chunk = new Uint8Array(21); const dv = new DataView(chunk.buffer);
    dv.setUint32(0, 9); chunk.set([0x70, 0x48, 0x59, 0x73], 4); dv.setUint32(8, ppm); dv.setUint32(12, ppm); chunk[16] = 1;
    dv.setUint32(17, crc32(chunk.subarray(4, 17)));
    const at = 8 + 25; // after signature + IHDR
    const out = new Uint8Array(buf.length + 21); out.set(buf.subarray(0, at)); out.set(chunk, at); out.set(buf.subarray(at), at + 21);
    return new Blob([out], { type: "image/png" });
  }
  async function tagJpeg(blob, dpi) {
    const buf = new Uint8Array(await blob.arrayBuffer());
    if (buf[2] === 0xFF && buf[3] === 0xE0 && buf[6] === 0x4A) { buf[13] = 1; buf[14] = dpi >> 8; buf[15] = dpi & 255; buf[16] = dpi >> 8; buf[17] = dpi & 255; }
    return new Blob([buf], { type: "image/jpeg" });
  }

  CBB.CoverStore = { add, get, restore, clearUnused, assets, blobToDataUrl, dataUrlToBlob, tagPng, tagJpeg, newId };
})();
