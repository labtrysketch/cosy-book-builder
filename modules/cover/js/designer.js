/* Cover Designer core: Fabric canvas, KDP guides, history, autosave, adding things, layout changes. */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  const D300 = 300;
  const LS_KEY = "cbb.cover.autosave.v1";
  const EXTRA = ["data", "selectable", "evented", "lockMovementX", "lockMovementY", "lockRotation", "lockScalingX", "lockScalingY", "name"];
  const TEXT_TYPES = ["textbox", "i-text", "text", "curvedText"];
  const px = v => v * D300;

  function create(container, project, api, els) {
    const f = window.fabric, KK = CBB.CoverKDP, S = CBB.CoverSetup, ST = CBB.CoverStore, AS = CBB.CoverAssets;
    const D = { api, project, listeners: {}, loading: false, zoom: 0.25, snap: true, imgTarget: "front", imgMode: "fill" };
    D.guides = { bleed: true, trim: true, safe: true, spine: true, hinge: true, barcode: true };
    D.on = (ev, fn) => { (D.listeners[ev] = D.listeners[ev] || []).push(fn); };
    D.emit = (ev, a) => (D.listeners[ev] || []).forEach(fn => { try { fn(a); } catch (e) { console.error(e); } });
    const toast = m => api.toast(m);

    /* ---------- fabric defaults ---------- */
    f.Object.prototype.set({ transparentCorners: false, cornerColor: "#ffffff", cornerStrokeColor: "#1557C0", borderColor: "#1557C0", cornerStyle: "circle", cornerSize: 13, borderScaleFactor: 2, padding: 2 });
    f.Object.prototype.snapAngle = 15; f.Object.prototype.snapThreshold = 5;

    const canvas = D.canvas = new f.Canvas(els.canvas, { backgroundColor: "#ffffff", preserveObjectStacking: true, selection: true, stopContextMenu: true, fireRightClick: true, enableRetinaScaling: true });
    const gctx = els.guides.getContext("2d");

    /* ---------- setup & spec ---------- */
    D.setup = S.normalize(project.data && project.data["cover-designer"] && project.data["cover-designer"].setup);
    D.spec = S.compute(D.setup);
    function sizeCanvas() {
      const z = D.zoom, sp = D.spec;
      canvas.setZoom(z);
      canvas.setDimensions({ width: Math.round(px(sp.W) * z), height: Math.round(px(sp.H) * z) });
      els.guides.width = canvas.getWidth(); els.guides.height = canvas.getHeight();
      els.guides.style.width = canvas.getWidth() + "px"; els.guides.style.height = canvas.getHeight() + "px";
      canvas.calcOffset(); drawGuides(); D.emit("zoom");
    }
    D.setZoom = z => { D.zoom = Math.max(0.05, Math.min(2, z)); sizeCanvas(); };
    D.fit = () => {
      const w = els.scroll.clientWidth - 48, h = els.scroll.clientHeight - 48;
      if (w < 50 || h < 50) return;
      D.setZoom(Math.min(w / px(D.spec.W), h / px(D.spec.H), 1));
    };

    /* ---------- guides overlay ---------- */
    let snapLines = [];
    function drawGuides() {
      const sp = D.spec, g = D.guides, z = D.zoom, s = D300 * z, c = gctx;
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, els.guides.width, els.guides.height);
      c.setTransform(s, 0, 0, s, 0, 0);
      const lw = px1 => px1 / s, dash = (a, b) => [lw(a), lw(b)];
      const union = { x: sp.back.x < sp.front.x ? sp.back.x : sp.front.x, y: sp.back.y, w: Math.abs(sp.front.x - sp.back.x) + sp.front.w, h: sp.back.h };
      const hc = sp.binding === "hardcover";
      if (g.bleed) {
        c.save(); c.beginPath(); c.rect(0, 0, sp.W, sp.H); c.rect(union.x, union.y, union.w, union.h);
        c.fillStyle = "rgba(236,72,120,.20)"; c.fill("evenodd"); c.restore();
        c.strokeStyle = "rgba(200,40,80,.85)"; c.lineWidth = lw(1.5); c.setLineDash(dash(6, 4)); c.strokeRect(0, 0, sp.W, sp.H);
        if (hc) { c.fillStyle = "rgba(180,35,58,.9)"; c.font = `${lw(11)}px sans-serif`; c.textAlign = "center"; c.fillText("WRAP: folds inside the board", sp.W / 2, sp.wrap * 0.6); }
        else { c.fillStyle = "rgba(180,35,58,.9)"; c.font = `${lw(11)}px sans-serif`; c.textAlign = "center"; c.fillText("BLEED", sp.W / 2, sp.bleed * 0.8 + lw(2)); }
      }
      if (g.spine) {
        const r = sp.spineRect;
        c.fillStyle = "rgba(21,87,192,.10)"; c.fillRect(r.x, union.y, r.w, union.h);
        c.strokeStyle = "rgba(21,87,192,.95)"; c.lineWidth = lw(1.5); c.setLineDash(dash(8, 5));
        [r.x, r.x + r.w].forEach(x => { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, sp.H); c.stroke(); });
        if (sp.spineSafe && sp.spineTextAllowed) { c.strokeStyle = "rgba(15,157,110,.9)"; c.setLineDash(dash(3, 3)); c.lineWidth = lw(1); const q = sp.spineSafe; c.strokeRect(q.x, q.y, q.w, q.h); }
        if (!sp.spineTextAllowed) {
          c.fillStyle = "rgba(180,35,58,.12)"; c.fillRect(r.x, union.y, r.w, union.h);
          c.save(); c.translate(r.x + r.w / 2, sp.H / 2); c.rotate(Math.PI / 2); c.fillStyle = "#B4233A"; c.font = `${lw(11)}px sans-serif`; c.textAlign = "center"; c.fillText("no spine text under " + KK.MIN_SPINE_TEXT_PAGES + " pages", 0, lw(4)); c.restore();
        }
      }
      if (g.hinge && hc) { c.fillStyle = "rgba(110,80,200,.16)"; sp.hinges.forEach(h => c.fillRect(h.x, h.y, h.w, h.h)); c.fillStyle = "#4B3FA0"; c.font = `${lw(10)}px sans-serif`; c.textAlign = "center"; sp.hinges.forEach(h => { c.save(); c.translate(h.x + h.w / 2, h.y + h.h * 0.15); c.rotate(Math.PI / 2); c.fillText("hinge: no text", 0, lw(3)); c.restore(); }); }
      if (g.safe) {
        c.strokeStyle = "rgba(15,157,110,.95)"; c.lineWidth = lw(1.5); c.setLineDash(dash(7, 4));
        [sp.backSafe, sp.frontSafe].forEach(q => c.strokeRect(q.x, q.y, q.w, q.h));
      }
      if (g.trim) {
        c.strokeStyle = "#111"; c.lineWidth = lw(2); c.setLineDash([]);
        [sp.back, sp.front].forEach(q => c.strokeRect(q.x, q.y, q.w, q.h));
      }
      if (g.barcode) {
        const b = sp.barcode;
        c.fillStyle = "rgba(255,200,0,.20)"; c.fillRect(b.x, b.y, b.w, b.h);
        c.strokeStyle = "rgba(190,140,0,.95)"; c.lineWidth = lw(1.5); c.setLineDash(dash(5, 3)); c.strokeRect(b.x, b.y, b.w, b.h);
        c.fillStyle = "#7A5C00"; c.font = `${lw(11)}px sans-serif`; c.textAlign = "center"; c.fillText("KDP barcode area " + KK.fmt(2, D.setup.units) + " × " + KK.fmt(1.2, D.setup.units), b.x + b.w / 2, b.y + b.h / 2 + lw(4));
      }
      c.setLineDash([]);
      c.strokeStyle = "#e0267a"; c.lineWidth = lw(1);
      snapLines.forEach(l => { c.beginPath(); if (l.x != null) { c.moveTo(l.x, 0); c.lineTo(l.x, sp.H); } else { c.moveTo(0, l.y); c.lineTo(sp.W, l.y); } c.stroke(); });
    }
    D.drawGuides = drawGuides;

    /* ---------- serialisation & history ---------- */
    function walk(objs, fn) { (objs || []).forEach(o => { fn(o); if (o.objects) walk(o.objects, fn); }); }
    function snapshot() {
      const j = canvas.toJSON(EXTRA);
      walk(j.objects, o => { if (o.type === "image" && o.data && o.data.assetId) o.src = "asset:" + o.data.assetId; });
      return JSON.stringify({ v: 1, setup: D.setup, objects: j.objects, background: j.background });
    }
    D.snapshot = snapshot;
    function assetIds(str) { const ids = new Set(); (str.match(/asset:[A-Za-z0-9]+/g) || []).forEach(m => ids.add(m.slice(6))); return [...ids]; }

    let hist = [], hi = -1, commitTimer = null;
    D.commit = (now) => {
      if (D.loading) return;
      clearTimeout(commitTimer);
      const run = () => {
        const s = snapshot();
        if (s === hist[hi]) return;
        hist = hist.slice(0, hi + 1); hist.push(s); if (hist.length > 80) hist.shift(); hi = hist.length - 1;
        D.emit("history"); D.emit("changed"); scheduleAutosave();
      };
      if (now) run(); else commitTimer = setTimeout(run, 220);
    };
    D.canUndo = () => hi > 0; D.canRedo = () => hi < hist.length - 1;
    D.undo = async () => { D.commit(true); if (hi > 0) { hi--; await restore(hist[hi]); } };
    D.redo = async () => { if (hi < hist.length - 1) { hi++; await restore(hist[hi]); } };

    async function restore(str, opts = {}) {
      const data = JSON.parse(str);
      const miss = await ST.restore(assetIds(str));
      D.loading = true;
      try {
        if (data.setup) { D.setup = S.normalize(data.setup); D.spec = S.compute(D.setup); }
        const objs = (data.objects || []).filter(o => {
          let ok = true;
          walk([o], x => {
            if (x.type === "image" && typeof x.src === "string" && x.src.startsWith("asset:")) {
              const a = ST.get(x.src.slice(6)); if (a) x.src = a.url; else ok = false;
            }
          });
          return ok;
        });
        if (miss.length) toast("Some images were missing from this browser and were skipped.");
        await new Promise(res => canvas.loadFromJSON({ version: "5.3.0", objects: objs, background: data.background || "#ffffff" }, res));
        await fixFonts();
      } finally { D.loading = false; }
      canvas.discardActiveObject(); sizeCanvas(); canvas.requestRenderAll();
      D.emit("setup"); D.emit("selection"); D.emit("layers"); D.emit("history"); D.emit("changed");
      if (!opts.noAutosave) scheduleAutosave();
    }
    D.restore = restore;
    async function fixFonts() {
      const fams = new Set();
      canvas.getObjects().forEach(o => { if (TEXT_TYPES.includes(o.type)) fams.add(o.fontFamily + "|" + (o.fontWeight || "400") + "|" + (o.fontStyle || "normal")); });
      await Promise.all([...fams].map(k => { const [a, b, c] = k.split("|"); return AS.ensureFont(a, b, c); }));
      canvas.getObjects().forEach(o => { if (TEXT_TYPES.includes(o.type)) { f.util.clearFabricFontCache(o.fontFamily); if (o.initDimensions) o.initDimensions(); if (o._recalc) o._recalc(); o.dirty = true; o.setCoords(); } });
    }

    /* autosave */
    let saveTimer = null;
    function scheduleAutosave() {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(autosaveNow, 700);
      D.emit("saving");
    }
    function autosaveNow() {
      try {
        const snap = hist[hi] || snapshot();
        localStorage.setItem(LS_KEY, JSON.stringify({ savedAt: Date.now(), snap }));
        const md = api.moduleData("cover-designer"); md.setup = JSON.parse(JSON.stringify(D.setup)); md.savedAt = Date.now();
        try { const w = canvas.getWidth() || 1; md.thumb = canvas.toDataURL({ format: "jpeg", quality: 0.7, multiplier: Math.min(1, 280 / w) }); } catch (e) { /* no thumb */ }
        api.changed();
        D.emit("saved", Date.now());
      } catch (e) { D.emit("saved", null); toast("Autosave is full. Use Save project to keep your work."); }
    }
    D.autosaveNow = autosaveNow;

    /* ---------- project file ---------- */
    D.projectJson = async (withImages = true) => {
      D.commit(true);
      const snap = hist[hi] || snapshot();
      const out = { kind: "cosy-cover-project", version: 1, savedAt: new Date().toISOString(), snap, assets: {} };
      if (withImages) for (const id of assetIds(snap)) { const a = ST.get(id); if (a) out.assets[id] = { name: a.name, data: await ST.blobToDataUrl(a.blob) }; }
      return out;
    };
    D.loadProject = async (obj) => {
      if (!obj || obj.kind !== "cosy-cover-project" || !obj.snap) throw new Error("That isn't a Cosy cover project file.");
      for (const [id, a] of Object.entries(obj.assets || {})) { if (!ST.get(id)) await ST.add(ST.dataUrlToBlob(a.data), a.name, id); }
      await restore(obj.snap);
      D.commit(true); D.fit();
    };
    D.newCover = async () => {
      D.loading = true; canvas.clear(); canvas.backgroundColor = "#ffffff"; D.loading = false;
      canvas.requestRenderAll(); D.commit(true); D.emit("layers"); D.emit("selection");
    };

    /* ---------- helpers ---------- */
    const objs = () => canvas.getObjects();
    const isText = o => o && TEXT_TYPES.includes(o.type);
    D.isText = isText;
    const mk = (o, name, role, extra) => { o.data = Object.assign({ name, role: role || "" }, o.data || {}, extra || {}); return o; };
    D.mk = mk;
    function addObj(o, opts = {}) {
      if (opts.index != null) canvas.insertAt(o, opts.index, false); else canvas.add(o);
      if (opts.select !== false) { canvas.setActiveObject(o); }
      o.setCoords(); canvas.requestRenderAll(); D.commit(true); D.emit("layers"); D.emit("selection");
      return o;
    }
    D.addObj = addObj;
    const region = key => { const r = D.spec.regions[key]; return r ? { x: px(r.x), y: px(r.y), w: px(r.w), h: px(r.h) } : null; };
    D.region = region;
    function frontCenter() { const r = D.spec.front; return { x: px(r.x + r.w / 2), y: px(r.y + r.h / 2) }; }
    D.nextName = base => { let n = 1; const names = new Set(objs().map(o => o.data && o.data.name)); while (names.has(n === 1 ? base : base + " " + n)) n++; return n === 1 ? base : base + " " + n; };

    /* ---------- images ---------- */
    function imgFromUrl(url) { return new Promise((res, rej) => f.Image.fromURL(url, im => (im && im.width ? res(im) : rej(new Error("Could not read that image."))), { crossOrigin: "anonymous" })); }
    function fitImage(img, target, mode) {
      const r = region(target);
      if (!r) return;
      const iw = img.width, ih = img.height;
      const sc = mode === "fit" ? Math.min(r.w / iw, r.h / ih) : Math.max(r.w / iw, r.h / ih);
      img.set({ scaleX: sc, scaleY: sc, angle: 0, flipX: false, flipY: false, originX: "center", originY: "center", left: r.x + r.w / 2, top: r.y + r.h / 2 });
      img.clipPath = mode === "fill" ? new f.Rect({ left: r.x, top: r.y, width: r.w, height: r.h, absolutePositioned: true }) : null;
      img.dirty = true; img.setCoords();
      img.data.target = target; img.data.mode = mode;
    }
    D.fitImage = (img, target, mode) => { fitImage(img, target || img.data.target || "front", mode || img.data.mode || "fill"); canvas.requestRenderAll(); D.commit(true); D.emit("selection"); };
    D.placeAsset = async (rec, target, mode, name) => {
      const img = await imgFromUrl(rec.url);
      mk(img, D.nextName(name || rec.name.replace(/\.[^.]+$/, "") || "Image"), "image", { assetId: rec.id, target, mode });
      img.cornerSize = 13;
      if (target === "free") {
        const fr = D.spec.front, maxW = px(fr.w) * 0.6; const sc = Math.min(1, maxW / img.width, px(fr.h) * 0.6 / img.height);
        const c = frontCenter(); img.set({ scaleX: sc, scaleY: sc, originX: "center", originY: "center", left: c.x, top: c.y });
      } else fitImage(img, target, mode);
      let idx = objs().findIndex(o => !(o.data && (o.data.role === "bg" || (o.type === "image" && o.data.target && o.data.target !== "free" && o.data.role !== "isbn"))));
      if (idx < 0) idx = objs().length;
      addObj(img, { index: target === "free" ? undefined : idx });
      return img;
    };
    D.addImageFile = async (file, target, mode) => {
      if (!file || !/^image\//.test(file.type || "image/")) { toast("Choose an image file (PNG, JPG or WEBP)."); return null; }
      toast("Adding " + file.name + "…");
      const rec = await ST.add(file, file.name);
      const img = await D.placeAsset(rec, target || D.imgTarget, mode || D.imgMode, file.name.replace(/\.[^.]+$/, ""));
      const dpi = Math.min(D300 * img.width / img.getScaledWidth(), D300 * img.height / img.getScaledHeight());
      toast(`${rec.w} × ${rec.h} px · ${Math.round(dpi)} DPI at print size${dpi < 300 ? " (KDP wants 300)" : ""}`);
      return img;
    };
    D.imageDpi = img => Math.min(D300 * img.width / img.getScaledWidth(), D300 * img.height / img.getScaledHeight());

    /* ---------- text ---------- */
    const PRESETS = {
      title:    { text: "Your Book Title", font: "Fredoka", weight: "700", pt: 78, fill: "#FFFFFF", outline: "#2C2A7A", ow: 14, align: "center", name: "Title" },
      subtitle: { text: "A cosy little subtitle", font: "Quicksand", weight: "700", pt: 30, fill: "#FFF6E3", align: "center", name: "Subtitle" },
      author:   { text: "Author Name", font: "Baloo 2", weight: "700", pt: 34, fill: "#FFFFFF", align: "center", name: "Author" },
      tagline:  { text: "100 pages of cosy fun", font: "Patrick Hand", weight: "400", pt: 26, fill: "#1A1850", align: "center", name: "Tagline" },
      body:     { text: "Write something here", font: "Quicksand", weight: "700", pt: 24, fill: "#1A1850", align: "left", name: "Text" }
    };
    D.addText = async (kind, where) => {
      const p = PRESETS[kind] || PRESETS.body;
      await AS.ensureFont(p.font, p.weight);
      const sp = D.spec, zone = where === "back" ? sp.backSafe : sp.frontSafe;
      const w = px(zone.w) * 0.9;
      const t = new f.Textbox(p.text, { width: w, fontFamily: p.font, fontWeight: p.weight, fontSize: p.pt * D300 / 72, fill: p.fill, textAlign: p.align, lineHeight: 1.05, paintFirst: "stroke", strokeLineJoin: "round" });
      if (p.outline) { t.stroke = p.outline; t.strokeWidth = p.ow; }
      const y = kind === "title" ? 0.18 : kind === "subtitle" ? 0.34 : kind === "author" ? 0.86 : 0.5;
      t.set({ left: px(zone.x) + (px(zone.w) - w) / 2, top: px(zone.y) + px(zone.h) * y });
      mk(t, D.nextName(p.name), "text");
      return addObj(t);
    };
    D.addCurvedText = async () => {
      await AS.ensureFont("Fredoka", "700");
      const z = D.spec.frontSafe;
      const t = new f.CurvedText("Curved title", { fontFamily: "Fredoka", fontWeight: "700", fontSize: 150, arc: 140, fill: "#FFFFFF", outlineColor: "#2C2A7A", outlineWidth: 12 });
      t.set({ originX: "center", originY: "center", left: px(z.x + z.w / 2), top: px(z.y) + px(z.h) * 0.3 });
      mk(t, D.nextName("Curved text"), "text");
      return addObj(t);
    };
    D.addSpineText = async () => {
      const sp = D.spec;
      if (!sp.spineTextAllowed) { toast(`KDP needs at least ${KK.MIN_SPINE_TEXT_PAGES} pages for spine text. Your book has ${sp.pages}.`); }
      await AS.ensureFont("Fredoka", "700");
      const ss = sp.spineSafe;
      const t = new f.IText("Your Book Title  ·  Author", { fontFamily: "Fredoka", fontWeight: "700", fill: "#FFFFFF", fontSize: 100, textAlign: "center" });
      if (ss) {
        const maxH = px(ss.w) * 0.78 / 1.16;
        t.set({ fontSize: Math.max(18, Math.min(140, maxH)) });
        if (t.width > px(ss.h)) t.set({ fontSize: t.fontSize * px(ss.h) / t.width });
      }
      const r = sp.spineRect;
      t.set({ originX: "center", originY: "center", angle: 90, left: px(r.x + r.w / 2), top: px(sp.H / 2) });
      mk(t, D.nextName("Spine text"), "spine");
      return addObj(t);
    };
    D.addSpineBand = (color) => {
      const sp = D.spec, r = sp.spineRect;
      objs().filter(o => o.data && o.data.role === "spine-band").forEach(o => canvas.remove(o));
      const rect = new f.Rect({ left: px(r.x), top: 0, width: px(r.w), height: px(sp.H), fill: color || "#2C2A7A", strokeWidth: 0 });
      mk(rect, "Spine colour", "spine-band");
      let idx = objs().findIndex(o => !(o.data && (o.data.role === "bg" || o.type === "image"))); if (idx < 0) idx = objs().length;
      return addObj(rect, { index: idx });
    };
    D.addBlurb = async () => {
      await AS.ensureFont("Quicksand", "700");
      const z = D.spec.backSafe;
      const text = "Cosy, calming and made for you.\n\nA short, friendly blurb goes here. Tell readers what's inside, who it's for, and why they'll love it.\n\n• Fun for every age\n• Easy to pick up and put down\n• A lovely little gift";
      const t = new f.Textbox(text, { width: px(z.w) * 0.88, fontFamily: "Quicksand", fontWeight: "700", fontSize: 26 * D300 / 72, fill: "#FFFFFF", textAlign: "left", lineHeight: 1.15 });
      t.set({ left: px(z.x) + px(z.w) * 0.06, top: px(z.y) + px(z.h) * 0.12 });
      mk(t, D.nextName("Back cover blurb"), "text");
      return addObj(t);
    };
    D.addQuote = async () => {
      await AS.ensureFont("Patrick Hand", "400");
      const z = D.spec.backSafe;
      const t = new f.Textbox("“So cosy, I couldn't put it down!”\n— Happy Reader", { width: px(z.w) * 0.8, fontFamily: "Patrick Hand", fontSize: 32 * D300 / 72, fill: "#FFE59A", textAlign: "center", lineHeight: 1.1 });
      t.set({ left: px(z.x) + px(z.w) * 0.1, top: px(z.y) + px(z.h) * 0.62 });
      mk(t, D.nextName("Review quote"), "text");
      return addObj(t);
    };
    /* convert the selected text into curved text (or back to a plain box) */
    D.toCurved = async (o) => {
      if (!o || !(o.type === "textbox" || o.type === "i-text")) return o;
      const c = o.getCenterPoint();
      const t = new f.CurvedText(String(o.text).replace(/\s*\n\s*/g, " "), { fontFamily: o.fontFamily, fontWeight: o.fontWeight, fontStyle: o.fontStyle, fontSize: o.fontSize * (o.scaleX || 1), fill: o.fill, arc: 120,
        outlineColor: o.stroke || "#ffffff", outlineWidth: o.stroke ? o.strokeWidth : 0, shadow: o.shadow, angle: o.angle, opacity: o.opacity, charSpacing: 0 });
      t.set({ originX: "center", originY: "center", left: c.x, top: c.y });
      t.data = JSON.parse(JSON.stringify(o.data || {})); t.data.name = t.data.name || "Curved text";
      const i = objs().indexOf(o); canvas.remove(o); canvas.insertAt(t, i, false); canvas.setActiveObject(t); t.setCoords();
      canvas.requestRenderAll(); D.commit(true); D.emit("layers"); D.emit("selection");
      return t;
    };

    /* ---------- shapes ---------- */
    let colorCycle = 0;
    D.addShape = (id, opts = {}) => {
      const def = AS.SHAPES.find(s => s.id === id); if (!def) return null;
      const palette = ["#6FD6D2", "#1557C0", "#FFC4D6", "#FFE59A", "#C9B8F5", "#2C2A7A"];
      const fill = opts.fill || palette[colorCycle++ % palette.length];
      const c = frontCenter(), S0 = Math.min(px(D.spec.front.w) * 0.32, 700);
      let o;
      const base = { fill, stroke: "#2C2A7A", strokeWidth: 0, originX: "center", originY: "center", left: c.x, top: c.y };
      if (def.kind === "rect") o = new f.Rect(Object.assign(base, { width: S0, height: S0 }));
      else if (def.kind === "rounded") o = new f.Rect(Object.assign(base, { width: S0 * 1.4, height: S0, rx: S0 * 0.18, ry: S0 * 0.18 }));
      else if (def.kind === "pill") o = new f.Rect(Object.assign(base, { width: S0 * 1.6, height: S0 * 0.5, rx: S0 * 0.25, ry: S0 * 0.25 }));
      else if (def.kind === "circle") o = new f.Circle(Object.assign(base, { radius: S0 / 2 }));
      else if (def.kind === "ellipse") o = new f.Ellipse(Object.assign(base, { rx: S0 * 0.7, ry: S0 * 0.45 }));
      else if (def.kind === "triangle") o = new f.Triangle(Object.assign(base, { width: S0, height: S0 * 0.9 }));
      else if (def.kind === "line") o = new f.Rect(Object.assign(base, { width: S0 * 1.6, height: 14, rx: 7, ry: 7 }));
      else { o = new f.Path(def.d, Object.assign(base, {})); const sc = S0 / Math.max(o.width, o.height); o.set({ scaleX: sc, scaleY: sc }); }
      mk(o, D.nextName(def.label), "shape", { shape: id });
      return addObj(o);
    };

    /* ---------- fills ---------- */
    function gradientFor(o, c1, c2, angle) {
      const w = o.width, h = o.height, a = (angle - 90) * Math.PI / 180;
      const L = (Math.abs(w * Math.cos(a)) + Math.abs(h * Math.sin(a))) / 2, cx = w / 2, cy = h / 2;
      return new f.Gradient({ type: "linear", gradientUnits: "pixels", coords: { x1: cx - L * Math.cos(a), y1: cy - L * Math.sin(a), x2: cx + L * Math.cos(a), y2: cy + L * Math.sin(a) }, colorStops: [{ offset: 0, color: c1 }, { offset: 1, color: c2 }] });
    }
    D.setGradient = (o, c1, c2, angle) => { o.data = o.data || {}; o.data.grad = { c1, c2, angle }; o.data.pattern = null; o.set("fill", gradientFor(o, c1, c2, angle)); o.dirty = true; canvas.requestRenderAll(); };
    D.setPattern = (o, id, c1, c2, size) => {
      o.data = o.data || {}; o.data.pattern = { id, c1, c2, size }; o.data.grad = null;
      const tile = AS.patternTile(id, c1, c2, 120);
      o.set("fill", new f.Pattern({ source: tile, repeat: "repeat", patternTransform: [size / 120, 0, 0, size / 120, 0, 0] })); o.dirty = true; canvas.requestRenderAll();
    };
    D.setBackground = (kind, a = {}) => {
      objs().filter(o => o.data && o.data.role === "bg").forEach(o => canvas.remove(o));
      const sp = D.spec;
      const r = new f.Rect({ left: 0, top: 0, width: px(sp.W), height: px(sp.H), fill: a.c1 || "#6FD6D2", strokeWidth: 0, selectable: true });
      mk(r, "Background", "bg");
      if (kind === "gradient") D.setGradient(r, a.c1 || "#6FD6D2", a.c2 || "#2C2A7A", a.angle == null ? 90 : a.angle);
      else if (kind === "pattern") D.setPattern(r, a.id || "dots", a.c1 || "#BDEEEA", a.c2 || "#6FD6D2", a.size || 240);
      canvas.insertAt(r, 0, false); canvas.setActiveObject(r); r.setCoords(); canvas.requestRenderAll(); D.commit(true); D.emit("layers"); D.emit("selection");
      return r;
    };

    /* ---------- barcode ---------- */
    D.addBarcodePlaceholder = () => {
      objs().filter(o => o.data && o.data.role === "barcode-placeholder").forEach(o => canvas.remove(o));
      const b = D.spec.barcode;
      const r = new f.Rect({ left: px(b.x), top: px(b.y), width: px(b.w), height: px(b.h), fill: "#ffffff", strokeWidth: 0 });
      mk(r, "Barcode box (white)", "barcode-placeholder");
      toast("White box added. KDP prints its barcode here when you leave your own out.");
      return addObj(r);
    };
    function isbn13(raw) {
      const d = String(raw || "").replace(/[\s-]/g, "");
      if (/^\d{9}[\dXx]$/.test(d)) { // ISBN-10 -> 13
        const core = "978" + d.slice(0, 9); let s = 0; for (let i = 0; i < 12; i++) s += +core[i] * (i % 2 ? 3 : 1);
        return core + ((10 - s % 10) % 10);
      }
      if (!/^\d{13}$/.test(d)) return null;
      let s = 0; for (let i = 0; i < 12; i++) s += +d[i] * (i % 2 ? 3 : 1);
      return ((10 - s % 10) % 10) === +d[12] ? d : null;
    }
    D.isbn13 = isbn13;
    D.addIsbn = async (raw) => {
      const code = isbn13(raw);
      if (!code) throw new Error("That isn't a valid ISBN. Enter the 13 digits (or the 10-digit version), with or without hyphens.");
      if (!window.JsBarcode) throw new Error("Barcode library not loaded.");
      const W = 1200, H = 720, bc = document.createElement("canvas");
      window.JsBarcode(bc, code, { format: "EAN13", width: 4, height: 300, margin: 0, displayValue: true, fontSize: 56, textMargin: 8, background: "#ffffff", lineColor: "#000000", flat: false });
      const out = document.createElement("canvas"); out.width = W; out.height = H;
      const x = out.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, W, H);
      const label = "ISBN " + code.slice(0, 3) + "-" + code.slice(3, 4) + "-" + code.slice(4, 9) + "-" + code.slice(9, 12) + "-" + code.slice(12);
      x.fillStyle = "#000"; x.font = "600 54px Arial, Helvetica, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(label, W / 2, 70);
      const maxW = W - 120, maxH = H - 150, sc = Math.min(maxW / bc.width, maxH / bc.height);
      x.drawImage(bc, (W - bc.width * sc) / 2, 125, bc.width * sc, bc.height * sc);
      const blob = await new Promise(r => out.toBlob(r, "image/png"));
      const rec = await ST.add(blob, "isbn-" + code + ".png");
      objs().filter(o => o.data && (o.data.role === "barcode-placeholder" || o.data.role === "isbn")).forEach(o => canvas.remove(o));
      const img = await imgFromUrl(rec.url), b = D.spec.barcode;
      img.set({ left: px(b.x), top: px(b.y), scaleX: px(b.w) / img.width, scaleY: px(b.h) / img.height });
      mk(img, "ISBN barcode " + code, "isbn", { assetId: rec.id, target: "free", isbn: code });
      toast("ISBN barcode added in the KDP barcode area. It must match the ISBN you enter on KDP.");
      return addObj(img);
    };

    /* ---------- alignment & layer ops ---------- */
    D.alignTo = (o, where) => {
      const sp = D.spec, b = o.getBoundingRect(true, true);
      const rect = where.startsWith("back") ? sp.back : where.startsWith("spine") ? sp.spineRect : where.startsWith("file") ? { x: 0, y: 0, w: sp.W, h: sp.H } : sp.front;
      const R = { x: px(rect.x), y: px(rect.y), w: px(rect.w), h: px(rect.h) };
      const dir = where.split(":")[1] || "center";
      let dx = 0, dy = 0;
      if (dir === "center") dx = R.x + R.w / 2 - (b.left + b.width / 2);
      if (dir === "left") dx = R.x - b.left; if (dir === "right") dx = R.x + R.w - (b.left + b.width);
      if (dir === "vcenter") dy = R.y + R.h / 2 - (b.top + b.height / 2);
      if (dir === "top") dy = R.y - b.top; if (dir === "bottom") dy = R.y + R.h - (b.top + b.height);
      o.set({ left: o.left + dx, top: o.top + dy }); o.setCoords(); canvas.requestRenderAll(); D.commit(true); D.emit("selection");
    };
    D.removeObj = o => { if (!o) return; canvas.remove(o); canvas.discardActiveObject(); canvas.requestRenderAll(); D.commit(true); D.emit("layers"); D.emit("selection"); };
    D.deleteSelected = () => { const a = canvas.getActiveObjects(); if (!a.length) return; canvas.discardActiveObject(); a.forEach(o => canvas.remove(o)); canvas.requestRenderAll(); D.commit(true); D.emit("layers"); D.emit("selection"); };
    D.duplicate = async () => {
      const a = canvas.getActiveObject(); if (!a) return;
      const cl = await new Promise(res => a.clone(res, EXTRA));
      cl.set({ left: a.left + 40, top: a.top + 40 });
      if (cl.data) { cl.data = Object.assign({}, cl.data); cl.data.name = D.nextName((a.data && a.data.name) || "Copy"); if (cl.data.role === "barcode-placeholder" || cl.data.role === "bg" || cl.data.role === "isbn") cl.data.role = "shape"; }
      canvas.add(cl); canvas.setActiveObject(cl); cl.setCoords(); canvas.requestRenderAll(); D.commit(true); D.emit("layers"); D.emit("selection");
    };
    D.reorder = (o, to) => {
      const n = objs().length; let i = objs().indexOf(o);
      if (to === "front") canvas.bringToFront(o); else if (to === "back") canvas.sendToBack(o);
      else if (to === "up") canvas.bringForward(o); else if (to === "down") canvas.sendBackwards(o);
      else if (typeof to === "number") canvas.moveTo(o, Math.max(0, Math.min(n - 1, to)));
      canvas.requestRenderAll(); D.commit(true); D.emit("layers");
    };
    D.toggleLock = o => { const l = !(o.data && o.data.locked); o.data = Object.assign(o.data || {}, { locked: l }); o.set({ lockMovementX: l, lockMovementY: l, lockRotation: l, lockScalingX: l, lockScalingY: l, hasControls: !l, selectable: !l, evented: !l }); if (l && canvas.getActiveObject() === o) { canvas.discardActiveObject(); } canvas.requestRenderAll(); D.commit(true); D.emit("layers"); D.emit("selection"); };
    D.toggleVisible = o => { o.set("visible", !o.visible); if (!o.visible && canvas.getActiveObject() === o) canvas.discardActiveObject(); canvas.requestRenderAll(); D.commit(true); D.emit("layers"); D.emit("selection"); };
    D.group = () => { const a = canvas.getActiveObject(); if (a && a.type === "activeSelection") { const g = a.toGroup(); mk(g, D.nextName("Group"), "group"); canvas.requestRenderAll(); D.commit(true); D.emit("layers"); D.emit("selection"); } };
    D.ungroup = () => { const a = canvas.getActiveObject(); if (a && a.type === "group") { a.toActiveSelection(); canvas.requestRenderAll(); D.commit(true); D.emit("layers"); D.emit("selection"); } };

    /* ---------- relayout when the book setup changes ---------- */
    D.applySetup = (newSetup, opts = {}) => {
      const old = D.spec;
      D.setup = S.normalize(newSetup);
      D.spec = S.compute(D.setup);
      const sp = D.spec;
      if (old && opts.relayout !== false) {
        const dy = px(sp.back.y - old.back.y);
        objs().forEach(o => {
          const role = o.data && o.data.role, c = o.getCenterPoint();
          if (role === "bg") { o.set({ left: 0, top: 0, width: px(sp.W), height: px(sp.H), scaleX: 1, scaleY: 1 }); if (o.data.grad) D.setGradient(o, o.data.grad.c1, o.data.grad.c2, o.data.grad.angle); o.setCoords(); return; }
          if (role === "spine-band") { o.set({ left: px(sp.spineRect.x), top: 0, width: px(sp.spineRect.w), height: px(sp.H), scaleX: 1, scaleY: 1 }); o.setCoords(); return; }
          if (role === "barcode-placeholder") { const b = sp.barcode; o.set({ left: px(b.x), top: px(b.y), width: px(b.w), height: px(b.h), scaleX: 1, scaleY: 1 }); o.setCoords(); return; }
          if (role === "isbn") { const b = sp.barcode; o.set({ left: px(b.x), top: px(b.y), scaleX: px(b.w) / o.width, scaleY: px(b.h) / o.height }); o.setCoords(); return; }
          if (o.type === "image" && o.data && o.data.target && o.data.target !== "free") { fitImage(o, o.data.target, o.data.mode || "fill"); return; }
          const inIn = c.x / D300;
          const inBack = (inIn >= old.regions.back.x && inIn < old.regions.back.x + old.regions.back.w);
          const inFront = (inIn >= old.regions.front.x && inIn <= old.regions.front.x + old.regions.front.w);
          const inSpine = !inBack && !inFront;
          if (role === "spine" || inSpine) { o.set({ left: o.left + px(sp.spineRect.x + sp.spineRect.w / 2) - c.x, top: o.top + dy }); }
          else if (inFront) o.set({ left: o.left + px(sp.front.x - old.front.x), top: o.top + dy });
          else o.set({ left: o.left + px(sp.back.x - old.back.x), top: o.top + dy });
          o.setCoords();
        });
      }
      sizeCanvas(); canvas.requestRenderAll();
      if (opts.commit !== false) D.commit(true);
      D.emit("setup"); D.emit("layers"); D.emit("selection"); D.emit("changed");
    };
    D.relayoutLite = () => { /* called while typing page counts: cheap redraw only */ D.spec = S.compute(D.setup); sizeCanvas(); D.emit("setup"); };

    /* ---------- events ---------- */
    canvas.on("selection:created", () => D.emit("selection"));
    canvas.on("selection:updated", () => D.emit("selection"));
    canvas.on("selection:cleared", () => D.emit("selection"));
    canvas.on("object:modified", e => {
      const o = e.target;
      if (o && (o.type === "textbox" || o.type === "curvedText") && (o.scaleX !== 1 || o.scaleY !== 1) && !o.group) {
        const corner = e.transform && e.transform.corner, sx = o.scaleX, sy = o.scaleY;
        if (o.type === "textbox" && (corner === "ml" || corner === "mr")) o.set({ width: Math.max(40, o.width * sx), scaleX: 1, scaleY: 1 });
        else { const k = Math.max(sx, sy) === 1 ? Math.min(sx, sy) : (Math.abs(sx - 1) > Math.abs(sy - 1) ? sx : sy); o.set({ fontSize: o.fontSize * k, scaleX: 1, scaleY: 1 }); if (o.type === "textbox") o.set({ width: o.width * k }); if (o.strokeWidth && o.type === "textbox") o.set({ strokeWidth: o.strokeWidth * k }); }
        o.setCoords();
      }
      snapLines = []; drawGuides(); D.commit(true); D.emit("selection"); D.emit("layers");
    });
    canvas.on("object:removed", () => { if (!D.loading) { D.emit("layers"); } });
    canvas.on("text:changed", () => { D.commit(); D.emit("selection"); });
    canvas.on("text:editing:exited", () => { D.commit(true); D.emit("layers"); });
    canvas.on("mouse:up", () => { if (snapLines.length) { snapLines = []; drawGuides(); } });
    canvas.on("object:moving", e => {
      if (!D.snap) return;
      const o = e.target, sp = D.spec, th = 10 / D.zoom;
      const b = o.getBoundingRect(true, true);
      const xs = [], ys = [];
      const addR = r => { xs.push(px(r.x), px(r.x + r.w / 2), px(r.x + r.w)); ys.push(px(r.y), px(r.y + r.h / 2), px(r.y + r.h)); };
      [sp.back, sp.front, sp.spineRect, sp.backSafe, sp.frontSafe].forEach(addR); xs.push(0, px(sp.W / 2), px(sp.W)); ys.push(0, px(sp.H / 2), px(sp.H));
      const cand = { x: [b.left, b.left + b.width / 2, b.left + b.width], y: [b.top, b.top + b.height / 2, b.top + b.height] };
      let best = { x: null, dx: th }, bestY = { y: null, dy: th };
      cand.x.forEach(cx => xs.forEach(t => { const d = Math.abs(t - cx); if (d < best.dx) best = { x: t, dx: d, shift: t - cx }; }));
      cand.y.forEach(cy => ys.forEach(t => { const d = Math.abs(t - cy); if (d < bestY.dy) bestY = { y: t, dy: d, shift: t - cy }; }));
      snapLines = [];
      if (best.x != null) { o.set("left", o.left + best.shift); snapLines.push({ x: best.x / D300 }); }
      if (bestY.y != null) { o.set("top", o.top + bestY.shift); snapLines.push({ y: bestY.y / D300 }); }
      drawGuides();
    });
    D.nudge = (dx, dy) => { const o = canvas.getActiveObject(); if (!o || o.isEditing) return; o.set({ left: o.left + dx, top: o.top + dy }); o.setCoords(); canvas.requestRenderAll(); D.commit(); };

    /* clipboard */
    let clip = null;
    D.copy = () => { const a = canvas.getActiveObject(); if (a) a.clone(c => { clip = c; }, EXTRA); };
    D.paste = () => { if (!clip) return; clip.clone(c => { c.set({ left: c.left + 50, top: c.top + 50, evented: true }); if (c.type === "activeSelection") { c.canvas = canvas; c.forEachObject(o => canvas.add(o)); c.setCoords(); } else canvas.add(c); clip.set({ left: clip.left + 50, top: clip.top + 50 }); canvas.setActiveObject(c); canvas.requestRenderAll(); D.commit(true); D.emit("layers"); }, EXTRA); };

    const onKey = e => {
      if (!els.root.isConnected || els.root.offsetParent === null) return;
      const tag = (e.target.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || e.target.isContentEditable) return;
      const a = canvas.getActiveObject(); if (a && a.isEditing) return;
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "z") { e.preventDefault(); e.shiftKey ? D.redo() : D.undo(); }
      else if (mod && e.key.toLowerCase() === "y") { e.preventDefault(); D.redo(); }
      else if (mod && e.key.toLowerCase() === "d") { e.preventDefault(); D.duplicate(); }
      else if (mod && e.key.toLowerCase() === "c") { D.copy(); }
      else if (mod && e.key.toLowerCase() === "v") { D.paste(); }
      else if (mod && e.key.toLowerCase() === "s") { e.preventDefault(); D.emit("save-request"); }
      else if (e.key === "Delete" || e.key === "Backspace") { if (a) { e.preventDefault(); D.deleteSelected(); } }
      else if (e.key.startsWith("Arrow") && a) { e.preventDefault(); const st = e.shiftKey ? 20 : 2; D.nudge(e.key === "ArrowLeft" ? -st : e.key === "ArrowRight" ? st : 0, e.key === "ArrowUp" ? -st : e.key === "ArrowDown" ? st : 0); }
    };
    document.addEventListener("keydown", onKey);
    D.destroy = () => { document.removeEventListener("keydown", onKey); try { autosaveNow(); } catch (e) { /* ignore */ } try { canvas.dispose(); } catch (e) { /* ignore */ } };

    /* ---------- boot ---------- */
    D.boot = async (pending) => {
      let restored = false;
      try {
        const raw = localStorage.getItem(LS_KEY);
        if (raw) { const o = JSON.parse(raw); if (o && o.snap) { await restore(o.snap, { noAutosave: true }); restored = true; D.restoredAt = o.savedAt; } }
      } catch (e) { console.warn("cover autosave restore failed", e); }
      if (!restored) { sizeCanvas(); }
      if (pending) D.applySetup(pending, { relayout: true });
      else if (restored) { /* keep */ } else D.applySetup(D.setup, { relayout: false });
      D.commit(true);
      return restored;
    };
    sizeCanvas();
    return D;
  }
  CBB.CoverDesigner = { create, TEXT_TYPES };
})();
