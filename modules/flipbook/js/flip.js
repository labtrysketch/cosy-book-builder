/* Flip-book corner: settings UI + the hooks that print the frames on Puzzle Creator pages.
   Data lives in project.data.flipbook, so Save JSON / Open / autosave keep it:
   { on, style, sizeIn, corner, edge, range, mode, nth, fps, srcName, srcKind, masters: [grey PNG data URLs] } */
(function () {
  "use strict";
  const CBB = (window.CBB = window.CBB || {});
  const NS = (window.CBBP = window.CBBP || {});
  const H = (NS.bookHooks = NS.bookHooks || {});
  ["planDiff", "beforeBuild", "prePuzzle", "geom", "afterPage", "pdfDoc"].forEach(k => { H[k] = H[k] || []; });
  const F = window.SBMFlip;
  const DEF = { on: false, style: "outline", sizeIn: 0.75, corner: "top", edge: 0.375, range: "puzzles", mode: "fit", nth: 2, fps: 24, srcName: "", srcKind: "", masters: [] };
  const KINDS = { puzzles: ["puzzles", "solutions"], all: ["puzzles", "solutions", "divider", "end", "notes"] };
  const MAX_MASTER = 300, MAX_FRAMES = 240;

  const proj = () => (CBB.getProject ? CBB.getProject() : CBB.S) || null;
  function settings(p) { p = p || proj(); if (!p) return null; p.data = p.data || {}; const d = (p.data.flipbook = p.data.flipbook || {}); for (const k in DEF) if (d[k] === undefined) d[k] = Array.isArray(DEF[k]) ? [] : DEF[k]; if (!Array.isArray(d.masters)) d.masters = []; return d; }
  const active = (S) => !!(S && S.on && S.masters.length);

  /* ---------- masters (grey PNG data URLs) <-> pixels ---------- */
  const decoded = new Map();   // dataURL -> {w,h,gray}
  async function decode(url) {
    if (decoded.has(url)) return decoded.get(url);
    const bm = await createImageBitmap(await (await fetch(url)).blob());
    const cv = document.createElement("canvas"); cv.width = bm.width; cv.height = bm.height;
    const cx = cv.getContext("2d", { willReadFrequently: true }); cx.drawImage(bm, 0, 0);
    const d = cx.getImageData(0, 0, bm.width, bm.height).data, g = new Uint8Array(bm.width * bm.height);
    for (let i = 0; i < g.length; i++) g[i] = d[i * 4];
    const f = { w: bm.width, h: bm.height, gray: g }; decoded.set(url, f); return f;
  }
  function grayCanvas(px, w, h, gray) {
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h || w;
    const cx = cv.getContext("2d"), im = cx.createImageData(cv.width, cv.height);
    for (let i = 0; i < gray.length; i++) { const v = gray[i]; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; }
    cx.putImageData(im, 0, 0); return cv;
  }

  /* ---------- print frames: B&W at 300 DPI, cached per look ---------- */
  let ready = null;   // { key, frames: [{canvas, url}] }
  const lookKey = (S) => [S.masters.length, S.masters[0] && S.masters[0].length, S.masters[S.masters.length - 1] && S.masters[S.masters.length - 1].slice(-40), S.style, S.sizeIn].join("|");
  async function prepare(S) {
    S = S || settings(); if (!active(S)) { ready = null; return null; }
    const key = lookKey(S); if (ready && ready.key === key) return ready;
    const grays = []; for (const u of S.masters) grays.push(await decode(u));
    const r = F.processGrayFrames(grays, { sizeIn: +S.sizeIn || 0.75, style: S.style, trim: true });
    const frames = r.frames.map(f => { const cv = grayCanvas(f.px, f.px, f.px, f.gray); return { canvas: cv, url: cv.toDataURL("image/png") }; });
    ready = { key, frames, px: r.px, srcDpi: r.srcDpi, lowRes: r.lowRes };
    return ready;
  }

  /* which pages get a frame, and which frame */
  function eligible(pages, S) {
    const kinds = KINDS[S.range] || KINDS.puzzles, first = pages.findIndex(p => p.kind === "puzzles"), out = [];
    pages.forEach((p, i) => { if (i % 2 === 0 && first >= 0 && i >= first && kinds.includes(p.kind)) out.push(i); });
    return out;
  }
  const seqCache = new WeakMap();
  function frameFor(pages, i, S) {
    let c = seqCache.get(pages);
    const sk = [S.range, S.mode, S.nth, S.masters.length].join("|");
    if (!c || c.sk !== sk) { const el = eligible(pages, S); c = { sk, el, order: F.sampleIndices(S.masters.length, el.length, S.mode, +S.nth || 2) }; seqCache.set(pages, c); }
    const k = c.el.indexOf(i); return k < 0 ? -1 : c.order[k];
  }
  function spot(g, S) {
    const tr = g.trim, size = +S.sizeIn || 0.75, edge = Math.max(0.25, +S.edge || 0.375);
    return { x: g.recto ? tr.x + tr.w - edge - size : tr.x + edge, y: S.corner === "bottom" ? tr.y + tr.h - edge - size : tr.y + edge, size };
  }

  /* keep the puzzles clear of the corner on every puzzle/answer page (both sides, so grids stay the same size) */
  H.geom.push((cfg, g, page) => {
    const S = settings(); if (!active(S) || !KINDS.puzzles.includes(page.kind)) return;
    const sp = spot(g, S), gap = 0.1, c = g.content;
    if (S.corner === "bottom") { const lim = sp.y - gap; if (c.y + c.h > lim) c.h = lim - c.y; }
    else { const need = sp.y + sp.size + gap; if (c.y < need) { c.h -= need - c.y; c.y = need; } }
  });
  H.afterPage.push((P, cfg, pages, i, g) => {
    const S = settings(); if (!active(S) || !ready || ready.key !== lookKey(S) || !g.recto) return;
    const fi = frameFor(pages, i, S); if (fi < 0 || !ready.frames[fi]) return;
    const sp = spot(g, S), fr = ready.frames[fi];
    if (P.kind === "pdf" && P.doc) P.doc.addImage(fr.url, "PNG", sp.x + (P.ox || 0), sp.y + (P.oy || 0), sp.size, sp.size, "cbbflip" + fi + "_" + ready.px, "FAST");
    else if (P.kind === "canvas" && P.ctx) P.ctx.drawImage(fr.canvas, sp.x + (P.ox || 0), sp.y + (P.oy || 0), sp.size, sp.size);
  });
  H.beforeBuild.push(async (cfg, onProgress) => { if (onProgress && active(settings())) onProgress(0, 1, "Preparing flip-book frames"); await prepare(); });

  /* ---------- readers: video / GIF / ZIP / PNGs / Page corners SVGs ---------- */
  const once = (t, n) => new Promise((res, rej) => { t.addEventListener(n, () => res(), { once: true }); t.addEventListener("error", () => rej(new Error("Could not read this video")), { once: true }); });
  function rgbaToGray(f) { const g = new Uint8Array(f.w * f.h); for (let i = 0; i < g.length; i++) { const a = f.data[i * 4 + 3] / 255; const y = 0.299 * f.data[i * 4] + 0.587 * f.data[i * 4 + 1] + 0.114 * f.data[i * 4 + 2]; g[i] = Math.round(y * a + 255 * (1 - a)); } return { w: f.w, h: f.h, gray: g }; }
  async function videoFrames(file, fps, onEach) {
    const v = document.createElement("video"); v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = URL.createObjectURL(file);
    await once(v, "loadeddata");
    const W = v.videoWidth, Hh = v.videoHeight, n = Math.min(MAX_FRAMES, Math.max(1, Math.round(v.duration * fps)));
    const cv = document.createElement("canvas"); cv.width = W; cv.height = Hh; const cx = cv.getContext("2d", { willReadFrequently: true }); const out = [];
    for (let i = 0; i < n; i++) {
      const t = Math.min(v.duration - 0.001, (i + 0.5) / fps); if (Math.abs(v.currentTime - t) > 1e-4) { v.currentTime = t; await once(v, "seeked"); }
      if (v.requestVideoFrameCallback) await Promise.race([new Promise(r => v.requestVideoFrameCallback(() => r())), new Promise(r => setTimeout(r, 120))]);
      cx.fillStyle = "#fff"; cx.fillRect(0, 0, W, Hh); cx.drawImage(v, 0, 0, W, Hh); out.push(rgbaToGray({ w: W, h: Hh, data: cx.getImageData(0, 0, W, Hh).data })); if (onEach) onEach(i + 1, n);
    }
    URL.revokeObjectURL(v.src); return out;
  }
  function gifFrames(buf) {
    const r = new GifReader(new Uint8Array(buf)), W = r.width, Hh = r.height, out = []; let cv = new Uint8ClampedArray(W * Hh * 4);
    for (let i = 0; i < Math.min(MAX_FRAMES, r.numFrames()); i++) {
      const info = r.frameInfo(i), prev = info.disposal === 3 ? cv.slice() : null;
      r.decodeAndBlitFrameRGBA(i, cv); out.push(rgbaToGray({ w: W, h: Hh, data: cv }));
      if (info.disposal === 2) for (let y = info.y; y < info.y + info.height; y++) cv.fill(0, (y * W + info.x) * 4, (y * W + info.x + info.width) * 4); else if (prev) cv = prev;
    }
    return out;
  }
  async function blobGray(blob, size) {
    const bm = await createImageBitmap(blob); const w = size || bm.width, h = size || bm.height;
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h; const cx = cv.getContext("2d", { willReadFrequently: true });
    cx.fillStyle = "#fff"; cx.fillRect(0, 0, w, h); cx.drawImage(bm, 0, 0, w, h); return rgbaToGray({ w, h, data: cx.getImageData(0, 0, w, h).data });
  }
  async function unzip(buf) {
    const dv = new DataView(buf), u8 = new Uint8Array(buf); let e = buf.byteLength - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error("That ZIP looks damaged");
    const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true); const out = [];
    for (let k = 0; k < n; k++) {
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lho = dv.getUint32(p + 42, true);
      const name = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nl)); p += 46 + nl + xl + cl;
      if (!/\.(png|jpe?g)$/i.test(name) || /(^|\/)(__MACOSX|\.)/.test(name)) continue;
      const start = lho + 30 + dv.getUint16(lho + 26, true) + dv.getUint16(lho + 28, true), data = buf.slice(start, start + csize);
      const bytes = method === 0 ? data : await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer();
      out.push({ name, blob: new Blob([bytes]) });
    }
    return out;
  }
  const natural = (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true });
  /* crop all frames to the animation's own content and shrink to <= 300 px, then keep as grey PNGs */
  function toMasters(grays) {
    let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; const W = grays[0].w, Hh = grays[0].h;
    for (const f of grays) for (let y = 0; y < f.h; y += 1) for (let x = 0; x < f.w; x += 1) if (f.gray[y * f.w + x] < 235) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) { x0 = 0; y0 = 0; x1 = W - 1; y1 = Hh - 1; }
    const side = Math.max(x1 - x0, y1 - y0) + 1, pad = Math.round(side * 0.04) + 2, S0 = side + pad * 2;
    const cx0 = Math.round((x0 + x1) / 2 - S0 / 2), cy0 = Math.round((y0 + y1) / 2 - S0 / 2), out = Math.min(MAX_MASTER, S0);
    return grays.map(f => {
      const src = grayCanvas(0, f.w, f.h, f.gray), cv = document.createElement("canvas"); cv.width = cv.height = out;
      const c = cv.getContext("2d"); c.fillStyle = "#fff"; c.fillRect(0, 0, out, out); c.imageSmoothingQuality = "high"; c.drawImage(src, cx0, cy0, S0, S0, 0, 0, out, out);
      return cv.toDataURL("image/png");
    });
  }
  async function readFiles(files, S, onStatus) {
    files = [...files]; const f = files[0]; let grays, kind;
    if (/\.gif$/i.test(f.name) || f.type === "image/gif") { kind = "GIF"; grays = gifFrames(await f.arrayBuffer()); }
    else if (/^video\//.test(f.type) || /\.(mp4|m4v|mov|webm)$/i.test(f.name)) { kind = "Video"; grays = await videoFrames(f, +S.fps || 24, (i, n) => onStatus("Reading video frame " + i + " of " + n + "…")); }
    else if (/\.zip$/i.test(f.name)) { kind = "ZIP"; const imgs = (await unzip(await f.arrayBuffer())).sort(natural).slice(0, MAX_FRAMES); if (!imgs.length) throw new Error("No PNG or JPG frames in that ZIP"); grays = []; for (const im of imgs) grays.push(await blobGray(im.blob)); }
    else { kind = "Frames"; const imgs = files.filter(x => /\.(png|jpe?g)$/i.test(x.name)).map(x => ({ name: x.webkitRelativePath || x.name, blob: x })).sort(natural).slice(0, MAX_FRAMES); if (!imgs.length) throw new Error("Please choose an MP4, MOV, GIF, ZIP or PNG frames"); grays = []; for (const im of imgs) grays.push(await blobGray(im.blob)); }
    onStatus("Turning " + grays.length + " frames into black & white…");
    return { kind, name: files.length > 1 ? files.length + " images" : f.name, masters: toMasters(grays) };
  }
  async function cornersFrames(p) {
    const fr = (p.data && p.data.corners && p.data.corners.flip && p.data.corners.flip.frames) || (CBB.CornersLogic ? CBB.CornersLogic.demoFrames(24) : []);
    if (!fr.length) throw new Error("Page corners has no flip-book frames yet");
    const grays = []; for (const f of fr) grays.push(await blobGray(new Blob([f.svg], { type: "image/svg+xml" }), 400));
    return { kind: "Page corners", name: (p.data.corners && p.data.corners.flip && p.data.corners.flip.setName) || "Page corners frames", masters: toMasters(grays) };
  }

  /* ---------- UI ---------- */
  let cur = null;
  function estimateSlots(p, S) {
    const md = p.data && p.data.puzzles && p.data.puzzles.cfg; if (!md || !NS.book) return 0;
    const pages = NS.book.estimatePages(md);
    if (S.range === "all") return Math.floor((pages - 2) / 2);
    let n = 0; for (const s of md.sets) { n += Math.ceil(s.count / s.perPage); if (md.answerKey) n += Math.ceil(s.count / s.solPerPage); }
    return Math.ceil(n / 2);
  }
  const TEMPLATE = `<div class="fb-wrap">
   <section>
    <div class="fb-card"><h2>🎞️ Flip-book corner</h2>
      <p class="mute">A little animation in the corner of each right-hand page of your Puzzle Creator book. Thumb the corners and it moves. Black &amp; white only, on a clean white background, so it prints sharply in a KDP black &amp; white interior.</p>
      <label class="pz-check"><input type="checkbox" id="fb_on"> Put the flip-book in my Puzzle Creator book</label>
      <div class="fb-drop" id="fb_drop" tabindex="0">Drop an <b>MP4, MOV, GIF</b>, a <b>ZIP of PNG frames</b> or PNG files here, or click to choose<input type="file" id="fb_file" accept="video/*,.mp4,.mov,.m4v,.gif,.zip,.png,.jpg,.jpeg" multiple hidden></div>
      <div class="fb-ctrl"><button type="button" class="fb-btn ghost" id="fb_corners">Use my Page corners frames</button><button type="button" class="fb-btn ghost" id="fb_clear">Remove animation</button></div>
      <div class="fb-grid">
        <label>Black &amp; white look <select id="fb_style"><option value="outline">Bold outlines + light grey (cosy)</option><option value="lineart">Line art only (crispest)</option><option value="contrast">High-contrast greyscale</option></select></label>
        <label>Frame size <select id="fb_size"><option value="0.5">0.5 in</option><option value="0.625">0.625 in</option><option value="0.75">0.75 in</option><option value="1">1 in</option></select></label>
        <label>Corner <select id="fb_corner"><option value="top">Top outer corner (right-hand pages)</option><option value="bottom">Bottom outer corner</option></select></label>
        <label>Distance from the edge <select id="fb_edge"><option value="0.25">0.25 in (KDP minimum)</option><option value="0.375">0.375 in</option><option value="0.5">0.5 in</option></select></label>
        <label>Which pages <select id="fb_range"><option value="puzzles">Puzzle &amp; answer pages</option><option value="all">Every page after the first puzzle</option></select></label>
        <label>Pick frames <select id="fb_mode"><option value="fit">Fit the animation to the pages</option><option value="nth">Every Nth frame (loops)</option></select></label>
        <label>N (for every Nth) <input type="number" id="fb_nth" min="1" max="20"></label>
        <label>Video frames per second <input type="number" id="fb_fps" min="4" max="30"></label>
      </div>
      <div class="fb-status" id="fb_status"></div>
    </div>
    <div class="fb-card fb-howto"><h3>💛 How to make your flip-book</h3><ol>
      <li><b>Make a short looping animation.</b> In Grok (or any animation tool), ask for about 5–6 seconds of a simple, cute character on a plain white background with bold outlines, and no camera moves.</li>
      <li><b>Save it as an MP4 or GIF.</b> A ZIP of PNG frames works too, or reuse your Page corners frames.</li>
      <li><b>Drop it in</b> above. It stays on your computer; nothing is uploaded.</li>
      <li><b>Choose the look:</b> black &amp; white style, size, corner (top-right is the default) and how frames are picked.</li>
      <li><b>Check the player</b> on the right. Press play or drag the slider page by page.</li>
      <li><b>Make the book</b> in Puzzle Creator: <b>Make my interior PDF</b>. The puzzles move down a little so nothing overlaps the corner.</li>
      <li><b>Thumb the corner!</b> Riffle the corners of the right-hand pages of your proof copy and watch it come to life. ✨</li></ol></div>
   </section>
   <section><div class="fb-card"><h3>Player</h3>
      <div class="fb-stage"><canvas class="fb-big" id="fb_big" width="220" height="220"></canvas><div class="fb-page" id="fb_page"><canvas id="fb_mini" width="60" height="60"></canvas></div></div>
      <div class="fb-ctrl"><button type="button" class="fb-btn" id="fb_play">⏸ Pause</button><input type="range" id="fb_scrub" min="0" max="0" value="0"><span id="fb_label" class="mute"></span></div>
      <p class="mute" style="font-size:12px">The player shows the frames in print order, one per right-hand page, at about 8 pages a second (like thumbing).</p>
   </div></section></div>`;

  function mount(container, project, api) {
    unmount();
    container.innerHTML = TEMPLATE;
    const $ = id => container.querySelector("#fb_" + id);
    const S = settings(project);
    let seq = [], k = 0, playing = true, timer = null, alive = true, busy = false;
    const status = h => { $("status").innerHTML = h; };
    const save = () => { project.data.flipbook = S; api.changed(); };
    function syncInputs() {
      $("on").checked = !!S.on; $("style").value = S.style; $("size").value = String(S.sizeIn); $("corner").value = S.corner; $("edge").value = String(S.edge);
      $("range").value = S.range; $("mode").value = S.mode; $("nth").value = S.nth; $("fps").value = S.fps; $("nth").disabled = S.mode !== "nth";
    }
    async function refresh() {
      if (!S.masters.length) { seq = []; status("No animation yet. Drop one in, or use your Page corners frames."); draw(); return; }
      status("Preparing frames…");
      const r = await prepare(Object.assign({}, S, { on: true })); if (!alive || !r) return;
      const slots = estimateSlots(project, S) || r.frames.length;
      seq = F.sampleIndices(S.masters.length, slots, S.mode, +S.nth || 2);
      $("scrub").max = Math.max(0, seq.length - 1); k = Math.min(k, seq.length - 1);
      status(`<b>${S.srcName || "Animation"}</b> (${S.srcKind}): ${S.masters.length} frames → about ${slots} right-hand pages. ${r.lowRes ? '<span class="warn">Source is about ' + r.srcDpi + " DPI at this size; a bigger source prints sharper.</span>" : "Prints at 300 DPI."}` + (S.on ? "" : ' <span class="warn">Tick the box above to put it in the book.</span>'));
      draw();
    }
    function draw() {
      const big = $("big"), bc = big.getContext("2d"); bc.fillStyle = "#fff"; bc.fillRect(0, 0, big.width, big.height);
      const mini = $("mini"), mc = mini.getContext("2d"); mc.fillStyle = "#fff"; mc.fillRect(0, 0, 60, 60);
      const pg = $("page"), ps = 150 / 6, sz = (+S.sizeIn || 0.75) * ps, ed = (+S.edge || 0.375) * ps;
      mini.style.width = mini.style.height = sz + "px"; mini.style.right = ed + "px"; mini.style.left = "auto";
      if (S.corner === "bottom") { mini.style.bottom = ed + "px"; mini.style.top = "auto"; } else { mini.style.top = ed + "px"; mini.style.bottom = "auto"; }
      if (!seq.length || !ready) { $("label").textContent = ""; return; }
      const fr = ready.frames[seq[k]]; if (!fr) return;
      bc.drawImage(fr.canvas, 0, 0, big.width, big.height); mc.drawImage(fr.canvas, 0, 0, 60, 60);
      $("scrub").value = k; $("label").textContent = `page ${k + 1} / ${seq.length} · frame ${seq[k] + 1}`;
    }
    function loop() { clearInterval(timer); timer = setInterval(() => { if (!alive) return clearInterval(timer); if (playing && seq.length) { k = (k + 1) % seq.length; draw(); } }, 125); }
    $("play").onclick = () => { playing = !playing; $("play").textContent = playing ? "⏸ Pause" : "▶ Play"; };
    $("scrub").oninput = e => { playing = false; $("play").textContent = "▶ Play"; k = +e.target.value; draw(); };
    const bindSel = (id, key, num) => { $(id).onchange = e => { S[key] = num ? +e.target.value : e.target.value; syncInputs(); save(); refresh(); }; };
    bindSel("style", "style"); bindSel("size", "sizeIn", 1); bindSel("corner", "corner"); bindSel("edge", "edge", 1); bindSel("range", "range"); bindSel("mode", "mode"); bindSel("nth", "nth", 1); bindSel("fps", "fps", 1);
    $("on").onchange = e => { S.on = e.target.checked; save(); refresh(); api.toast(S.on ? "Flip-book is on for your puzzle book." : "Flip-book is off."); };
    async function take(job) {
      if (busy) return; busy = true;
      try { const r = await job(); S.masters = r.masters; S.srcKind = r.kind; S.srcName = r.name; S.on = true; ready = null; syncInputs(); save(); await refresh(); api.toast("Animation loaded: " + r.masters.length + " frames 🎞️"); }
      catch (e) { status('<span class="warn">' + (e.message || e) + "</span>"); }
      finally { busy = false; }
    }
    const drop = $("drop");
    drop.onclick = () => $("file").click(); drop.onkeydown = e => { if (e.key === "Enter" || e.key === " ") $("file").click(); };
    $("file").onchange = e => { const f = e.target.files; if (f && f.length) take(() => readFiles(f, S, status)); e.target.value = ""; };
    drop.ondragover = e => { e.preventDefault(); drop.classList.add("over"); }; drop.ondragleave = () => drop.classList.remove("over");
    drop.ondrop = e => { e.preventDefault(); drop.classList.remove("over"); if (e.dataTransfer.files.length) take(() => readFiles(e.dataTransfer.files, S, status)); };
    $("corners").onclick = () => take(() => cornersFrames(project));
    $("clear").onclick = () => { if (!S.masters.length || !confirm("Remove the flip-book animation from this book?")) return; S.masters = []; S.on = false; ready = null; save(); refresh(); };
    syncInputs(); refresh(); loop();
    cur = { destroy() { alive = false; clearInterval(timer); } };
  }
  function unmount() { if (cur) { cur.destroy(); cur = null; } }

  CBB.FlipUI = { mount, unmount };
  CBB.Flipbook = { settings, prepare, eligible, frameFor, active: () => active(settings()), readFiles, get ready() { return ready; } };
})();
