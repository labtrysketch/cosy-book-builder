// Cosy Book Builder · Recent books and book codes
// GET  /api/recent  → { configured, entries }
// PUT  /api/recent  → merge entries (never auto-deletes; deletes need an explicit deleted:true tombstone)
//
// Needs a Vercel Blob store connected to this project (BLOB_READ_WRITE_TOKEN or OIDC + BLOB_STORE_ID).
// If the store is missing, GET still answers configured:false so the browser can keep a local copy.

const PATH = "cbb-recent.json";

function cors(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,PUT,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Cache-Control", "no-store");
}

function configured() {
  return !!(process.env.BLOB_READ_WRITE_TOKEN || (process.env.BLOB_STORE_ID && process.env.VERCEL_OIDC_TOKEN) || process.env.BLOB_STORE_ID);
}

function blobLib() {
  try { return require("@vercel/blob"); } catch (e) { return null; }
}

async function readStore() {
  const blob = blobLib();
  if (!blob || !configured()) return { configured: false, entries: [] };
  try {
    const listed = await blob.list({ prefix: PATH, limit: 10 });
    const hit = (listed.blobs || []).find(b => b.pathname === PATH) || (listed.blobs || [])[0];
    if (!hit) return { configured: true, entries: [] };
    let text = "";
    if (typeof blob.get === "function") {
      const access = process.env.BLOB_ACCESS === "public" ? "public" : "private";
      const got = await blob.get(PATH, { access, useCache: false }).catch(() => null)
        || await blob.get(PATH, { access: access === "private" ? "public" : "private", useCache: false }).catch(() => null);
      if (got && got.stream) text = await new Response(got.stream).text();
    }
    if (!text && hit.url) {
      const headers = {};
      const token = process.env.BLOB_READ_WRITE_TOKEN || process.env.VERCEL_OIDC_TOKEN;
      if (token) headers.Authorization = "Bearer " + token;
      const r = await fetch(hit.url, { headers });
      if (r.ok) text = await r.text();
    }
    const data = text ? JSON.parse(text) : { entries: [] };
    return { configured: true, entries: Array.isArray(data.entries) ? data.entries : [] };
  } catch (e) {
    return { configured: true, entries: [], error: String(e.message || e) };
  }
}

function mergeEntries(a, b) {
  const map = new Map();
  [...(a || []), ...(b || [])].forEach(raw => {
    if (!raw || !raw.id) return;
    const prev = map.get(raw.id);
    if (!prev) { map.set(raw.id, raw); return; }
    const newer = (raw.updatedAt || raw.createdAt || 0) >= (prev.updatedAt || prev.createdAt || 0) ? raw : prev;
    const older = newer === raw ? prev : raw;
    map.set(raw.id, Object.assign({}, older, newer, {
      createdAt: Math.min(prev.createdAt || newer.createdAt || Date.now(), raw.createdAt || prev.createdAt || Date.now()),
      deleted: !!(prev.deleted || raw.deleted),
      note: newer.note != null ? newer.note : older.note,
      nickname: newer.nickname != null ? newer.nickname : older.nickname
    }));
  });
  return [...map.values()].sort((x, y) => (y.updatedAt || y.createdAt || 0) - (x.updatedAt || x.createdAt || 0));
}

async function writeStore(entries) {
  const blob = blobLib();
  if (!blob || !configured()) return false;
  const body = JSON.stringify({ version: 1, savedAt: Date.now(), entries });
  const access = process.env.BLOB_ACCESS === "public" ? "public" : "private";
  try {
    await blob.put(PATH, body, { access, addRandomSuffix: false, allowOverwrite: true, contentType: "application/json", cacheControlMaxAge: 60 });
    return true;
  } catch (e) {
    if (access === "private") {
      await blob.put(PATH, body, { access: "public", addRandomSuffix: false, allowOverwrite: true, contentType: "application/json", cacheControlMaxAge: 60 });
      return true;
    }
    throw e;
  }
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    if (req.body && typeof req.body === "object") return resolve(req.body);
    if (typeof req.body === "string") {
      try { return resolve(JSON.parse(req.body)); } catch (e) { return reject(e); }
    }
    let raw = "";
    req.on("data", c => { raw += c; if (raw.length > 4_500_000) reject(new Error("too large")); });
    req.on("end", () => {
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); } catch (e) { reject(e); }
    });
    req.on("error", reject);
  });
}

module.exports = async (req, res) => {
  cors(res);
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method === "GET") {
    const data = await readStore();
    return res.status(200).json(data);
  }
  if (req.method === "PUT") {
    if (!configured() || !blobLib()) {
      return res.status(200).json({ configured: false, entries: [], message: "Blob store is not connected yet." });
    }
    try {
      const body = await readBody(req);
      const incoming = Array.isArray(body.entries) ? body.entries : [];
      const current = await readStore();
      const merged = mergeEntries(current.entries, incoming);
      await writeStore(merged);
      return res.status(200).json({ configured: true, entries: merged });
    } catch (e) {
      return res.status(500).json({ configured: true, error: String(e.message || e) });
    }
  }
  return res.status(405).json({ error: "Use GET or PUT" });
};

module.exports._test = { mergeEntries };
