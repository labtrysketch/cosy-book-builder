import puppeteer from "puppeteer-core";
import fs from "fs";
const OUT = "/workspace/book-builder/exports"; fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const SHOT = "/workspace/book-builder/screenshots";
const results = []; let fails = 0;
const ok = (name, cond, info = "") => { results.push((cond ? "PASS " : "FAIL ") + name + (info ? " — " + info : "")); console.log(results[results.length - 1]); if (!cond) fails++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox", "--window-size=1600,1000"] });
const p = await b.newPage(); await p.setViewport({ width: 1600, height: 1000 });
const cdp = await p.createCDPSession(); await cdp.send("Browser.setDownloadBehavior", { behavior: "allow", downloadPath: OUT });
const errs = []; p.on("pageerror", e => { errs.push(e.message); console.log("[pageerror]", e.message); });
p.on("console", m => { if (m.type() === "error" && !/404/.test(m.text())) console.log("[console.error]", m.text().slice(0, 200)); });
p.on("dialog", d => d.accept());
async function waitFile(re, t = 20000) { const s = Date.now(); while (Date.now() - s < t) { const f = fs.readdirSync(OUT).find(x => re.test(x) && !x.endsWith(".crdownload")); if (f) { await sleep(300); return OUT + "/" + f; } await sleep(200); } return null; }
const mediaBox = file => { const t = fs.readFileSync(file).toString("latin1"); const m = t.match(/\/MediaBox\s*\[\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\]/); return m ? { w: (+m[3] - +m[1]) / 72, h: (+m[4] - +m[2]) / 72, pages: (t.match(/\/Type\s*\/Page[^s]/g) || []).length } : null; };
const pngInfo = file => { const d = fs.readFileSync(file); const w = d.readUInt32BE(16), h = d.readUInt32BE(20); let dpi = null; const i = d.indexOf("pHYs"); if (i > 0) dpi = Math.round(d.readUInt32BE(i + 4) * 0.0254); return { w, h, dpi }; };
const jpgInfo = file => { const d = fs.readFileSync(file); let i = 2; while (i < d.length) { if (d[i] !== 0xFF) { i++; continue; } const m = d[i + 1]; if (m >= 0xC0 && m <= 0xC3) return { h: d.readUInt16BE(i + 5), w: d.readUInt16BE(i + 7), dpi: d[13] === 1 ? d.readUInt16BE(14) : null }; i += 2 + d.readUInt16BE(i + 2); } return null; };

/* ===== Designer ===== */
await p.goto("http://localhost:8765/modules/cover/index.html#cover-designer", { waitUntil: "networkidle2" });
await p.evaluate(() => localStorage.clear()); await p.reload({ waitUntil: "networkidle2" }); await sleep(800);
ok("designer mounts", await p.evaluate(() => !!window.CBB.__coverDesigner));
await p.evaluate(() => window.CBB.__coverDesigner.loadSample());
await sleep(3500);
const nObj = await p.evaluate(() => window.CBB.__coverDesigner.canvas.getObjects().length);
ok("sample cover built", nObj >= 10, nObj + " layers");
await p.evaluate(() => window.CBB.__coverDesigner.fit()); await sleep(600);
await p.screenshot({ path: SHOT + "/cover.png" });
const spec = await p.evaluate(() => { const s = window.CBB.__coverDesigner.spec; return { W: s.W, H: s.H, px: s.px, spine: s.spine }; });
ok("spec 6x9/120pg white = 12.52 x 9.25 in", Math.abs(spec.W - 12.52) < 0.001 && Math.abs(spec.H - 9.25) < 0.001, spec.W.toFixed(4) + " x " + spec.H);
ok("canvas px 3756 x 2775", spec.px.W === 3756 && spec.px.H === 2775);
const cs = await p.evaluate(() => { const c = window.CBB.__coverDesigner.canvas; return { w: c.getWidth() / c.getZoom(), h: c.getHeight() / c.getZoom() }; });
ok("fabric logical canvas = 3756 x 2775", Math.round(cs.w) === 3756 && Math.round(cs.h) === 2775, JSON.stringify(cs));
const checks0 = await p.evaluate(() => window.CBB.CoverChecks.check(window.CBB.__coverDesigner.canvas.getObjects(), window.CBB.__coverDesigner.spec).map(x => x.level + ": " + x.text));
console.log("checks on sample:", checks0);
ok("sample passes safe-zone checks", !checks0.some(x => /safe|outside/.test(x)), checks0.join(" | "));

// exports
await p.evaluate(() => document.querySelector('[data-act=exportPdf]').click());
const pdf = await waitFile(/\.pdf$/);
ok("PDF downloaded", !!pdf, pdf);
if (pdf) { const mb = mediaBox(pdf); ok("PDF page size 12.52 x 9.25 in (single page)", mb && Math.abs(mb.w - 12.52) < 0.005 && Math.abs(mb.h - 9.25) < 0.005 && mb.pages === 1, JSON.stringify(mb) + " " + (fs.statSync(pdf).size / 1e6).toFixed(2) + " MB"); }
await p.evaluate(() => document.querySelector('[data-act=exportPng]').click());
const png = await waitFile(/\.png$/); ok("PNG downloaded", !!png);
if (png) { const i = pngInfo(png); ok("PNG 3756 x 2775 @ 300 dpi", i.w === 3756 && i.h === 2775 && i.dpi === 300, JSON.stringify(i)); fs.copyFileSync(png, SHOT + "/cover-export-preview.png"); }
await p.select("#cvdFrontMode", "ebook");
await p.evaluate(() => document.querySelector('[data-act=exportJpg]').click());
const jpg = await waitFile(/ebook.*\.jpg$/); ok("ebook JPG downloaded", !!jpg);
if (jpg) { const i = jpgInfo(jpg); ok("ebook JPG 1600 x 2560 (1.6:1)", i.w === 1600 && i.h === 2560, JSON.stringify(i)); }
await p.select("#cvdFrontMode", "print");
await p.evaluate(() => document.querySelector('[data-act=exportJpg]').click());
const jpg2 = await waitFile(/front\.jpg$/); if (jpg2) { const i = jpgInfo(jpg2); ok("print front JPG 1800 x 2700", i.w === 1800 && i.h === 2700, JSON.stringify(i)); } else ok("print front JPG downloaded", false);

// warnings: text outside safe zone, low-res image
await p.evaluate(async () => { const D = window.CBB.__coverDesigner; const t = await D.addText("body"); t.set({ left: 20, top: 20, text: "Too close to the edge" }); t.setCoords(); D.commit(true); });
await sleep(500);
const c1 = await p.evaluate(() => window.CBB.__coverDesigner.lastChecks.map(x => x.level + ": " + x.text));
ok("warns on text outside safe zone", c1.some(x => /safe zone/.test(x)), c1.find(x => /safe zone/.test(x)));
// low res: generate a 1000x1000 PNG and import as full wrap
const lowres = await p.evaluate(async () => { const c = document.createElement("canvas"); c.width = 1000; c.height = 700; const x = c.getContext("2d"); x.fillStyle = "#6FD6D2"; x.fillRect(0, 0, 1000, 700); x.fillStyle = "#fff"; x.fillRect(100, 100, 300, 300); const blob = await new Promise(r => c.toBlob(r)); const f = new File([blob], "lowres.png", { type: "image/png" }); const D = window.CBB.__coverDesigner; const img = await D.addImageFile(f, "wrap", "fill"); return D.imageDpi(img); });
await sleep(500);
const c2 = await p.evaluate(() => window.CBB.__coverDesigner.lastChecks.map(x => x.level + ": " + x.text));
ok("warns on low-resolution image", c2.some(x => /DPI at print size/.test(x)), c2.find(x => /DPI/.test(x)));
await p.screenshot({ path: SHOT + "/cover-warnings.png" });
await p.evaluate(() => { const D = window.CBB.__coverDesigner; D.removeObj(D.canvas.getObjects().find(o => o.data && o.data.name === "lowres")); });

// undo / redo
const before = await p.evaluate(() => window.CBB.__coverDesigner.canvas.getObjects().length);
await p.evaluate(() => window.CBB.__coverDesigner.addShape("heart")); await sleep(300);
const after = await p.evaluate(() => window.CBB.__coverDesigner.canvas.getObjects().length);
await p.evaluate(() => window.CBB.__coverDesigner.undo()); await sleep(1200);
const undone = await p.evaluate(() => window.CBB.__coverDesigner.canvas.getObjects().length);
await p.evaluate(() => window.CBB.__coverDesigner.redo()); await sleep(1200);
const redone = await p.evaluate(() => window.CBB.__coverDesigner.canvas.getObjects().length);
ok("undo/redo", after === before + 1 && undone === before && redone === after, `${before} -> ${after} -> ${undone} -> ${redone}`);

// page count change moves front objects
const frontX0 = await p.evaluate(() => { const D = window.CBB.__coverDesigner; return D.canvas.getObjects().find(o => o.data && o.data.name === "Title").left; });
await p.evaluate(() => { const D = window.CBB.__coverDesigner; D.applySetup(Object.assign({}, D.setup, { pages: 300 })); });
await sleep(500);
const sp2 = await p.evaluate(() => { const D = window.CBB.__coverDesigner; return { W: D.spec.W, tl: D.canvas.getObjects().find(o => o.data && o.data.name === "Title").left, spine: D.spec.spine }; });
ok("300 pages: width 12.52 -> 12.9266 and front art shifts with the spine", Math.abs(sp2.W - (12.25 + 300 * 0.002252)) < 0.0005 && Math.abs((sp2.tl - frontX0) - (300 - 120) * 0.002252 * 300) < 0.5, JSON.stringify(sp2) + " shift " + (sp2.tl - frontX0).toFixed(1));
await p.evaluate(() => { const D = window.CBB.__coverDesigner; D.applySetup(Object.assign({}, D.setup, { pages: 120 })); }); await sleep(300);

// autosave -> reload restore
await sleep(1200);
await p.evaluate(() => window.CBB.__coverDesigner.autosaveNow());
const lsLen = await p.evaluate(() => (localStorage.getItem("cbb.cover.autosave.v1") || "").length);
ok("autosave in localStorage", lsLen > 1000, lsLen + " chars");
await p.reload({ waitUntil: "networkidle2" }); await sleep(2500);
const restored = await p.evaluate(() => window.CBB.__coverDesigner.canvas.getObjects().length);
ok("reload restores the cover (incl. image from IndexedDB)", restored >= 10 && await p.evaluate(() => window.CBB.__coverDesigner.canvas.getObjects().some(o => o.type === "image")), restored + " layers");

// save/load project JSON
const proj = await p.evaluate(async () => { const o = await window.CBB.__coverDesigner.projectJson(true); return { kind: o.kind, assets: Object.keys(o.assets).length, size: JSON.stringify(o).length }; });
ok("project JSON includes images", proj.kind === "cosy-cover-project" && proj.assets >= 1, JSON.stringify(proj));
await p.evaluate(async () => { const D = window.CBB.__coverDesigner; const o = await D.projectJson(true); window.__saved = JSON.stringify(o); await D.newCover(); });
ok("new blank cover", await p.evaluate(() => window.CBB.__coverDesigner.canvas.getObjects().length) === 0);
await p.evaluate(async () => { await window.CBB.__coverDesigner.loadProject(JSON.parse(window.__saved)); }); await sleep(800);
ok("project JSON loads back", await p.evaluate(() => window.CBB.__coverDesigner.canvas.getObjects().length) >= 10);

// ISBN barcode + curved text
const isbn = await p.evaluate(async () => { const D = window.CBB.__coverDesigner; try { const o = await D.addIsbn("978-1-4028-9462-6"); return { ok: true, b: D.spec.barcode, left: o.left / 300, top: o.top / 300 }; } catch (e) { return { err: e.message }; } });
ok("ISBN-13 barcode placed in KDP barcode area", isbn.ok && Math.abs(isbn.left - isbn.b.x) < 0.01 && Math.abs(isbn.top - isbn.b.y) < 0.01, JSON.stringify(isbn));
const badIsbn = await p.evaluate(async () => { try { await window.CBB.__coverDesigner.addIsbn("978-1-4028-9462-1"); return "accepted"; } catch (e) { return "rejected"; } });
ok("bad ISBN check digit rejected", badIsbn === "rejected");
await p.screenshot({ path: SHOT + "/cover-isbn.png" });

// hardcover layout
await p.evaluate(() => { const D = window.CBB.__coverDesigner; D.applySetup(Object.assign({}, D.setup, { binding: "hardcover" })); }); await sleep(800);
await p.evaluate(() => window.CBB.__coverDesigner.fit()); await sleep(400);
const hc = await p.evaluate(() => { const s = window.CBB.__coverDesigner.spec; return { W: s.W, H: s.H }; });
ok("hardcover 6x9 120 white = 13.6 x 10.417", Math.abs(hc.H - 10.4173) < 0.001 && Math.abs(hc.W - (2 * 0.59055 + 2 * 6.19685 + 120 * 0.002252 + 0.18898)) < 0.001, JSON.stringify(hc));
await p.screenshot({ path: SHOT + "/cover-hardcover.png" });
ok("no page errors in designer", errs.length === 0, errs.join(" | "));

/* ===== Calculator ===== */
fs.rmSync("/workspace/book-builder/exports-designer", { recursive: true, force: true }); fs.cpSync(OUT, "/workspace/book-builder/exports-designer", { recursive: true }); fs.readdirSync(OUT).forEach(f => fs.unlinkSync(OUT + "/" + f));
await p.goto("http://localhost:8765/modules/cover/index.html#cover-calculator", { waitUntil: "networkidle2" }); await sleep(800);
const txt = await p.evaluate(() => document.querySelector("#cvrOut").innerText);
console.log(txt.replace(/\n+/g, " | ").slice(0, 400));
await p.evaluate(() => { const b = [...document.querySelectorAll(".cvr-seg button")].find(x => x.dataset.v === "paperback"); b.click(); });
await p.evaluate(() => { const i = document.querySelector("input[type=number][id$=pages]"); i.value = 200; i.dispatchEvent(new Event("input", { bubbles: true })); });
await sleep(300);
const t2 = await p.evaluate(() => document.querySelector("#cvrOut").innerText);
ok("calculator 6x9/200 white shows 12.7 x 9.25 and 0.45 spine", /12\.7 in × 9\.25 in/.test(t2) && /0\.45 in/.test(t2), t2.split("\n").slice(0, 4).join(" "));
await p.evaluate(() => document.querySelector("#cvrPdf").click()); const cpdf = await waitFile(/template.*\.pdf$/);
ok("calculator PDF template", !!cpdf); if (cpdf) { const mb = mediaBox(cpdf); ok("template PDF size 12.7004 x 9.25", mb && Math.abs(mb.w - 12.7004) < 0.005 && Math.abs(mb.h - 9.25) < 0.005, JSON.stringify(mb)); }
await p.evaluate(() => document.querySelector("#cvrPng").click()); const cpng = await waitFile(/template.*\.png$/);
if (cpng) { const i = pngInfo(cpng); ok("template PNG 3810 x 2775", i.w === 3810 && i.h === 2775, JSON.stringify(i)); fs.copyFileSync(cpng, SHOT + "/calc-template-6x9-200.png"); }
// hardcover
await p.evaluate(() => [...document.querySelectorAll(".cvr-seg button")].find(x => x.dataset.v === "hardcover").click()); await sleep(300);
const t3 = await p.evaluate(() => document.querySelector("#cvrOut").innerText);
ok("calculator hardcover 6x9/200 white = 14.214 x 10.417 in", /14\.214 in × 10\.417 in/.test(t3), t3.split("\n").slice(0, 3).join(" "));
await p.screenshot({ path: SHOT + "/calculator-hardcover.png" });
// mm units
await p.evaluate(() => [...document.querySelectorAll(".cvr-seg button")].find(x => x.dataset.v === "mm").click()); await sleep(300);
const t4 = await p.evaluate(() => document.querySelector("#cvrOut").innerText);
ok("units mm", /361\.0\d mm × 264\.6\d? mm/.test(t4), t4.split("\n").slice(0, 3).join(" "));
// open in designer
await p.evaluate(() => document.querySelector("#cvrOpen").click()); await sleep(2500);
const hs = await p.evaluate(() => { const D = window.CBB.__coverDesigner; return { b: D.setup.binding, pages: D.setup.pages, units: D.setup.units, hash: location.hash }; });
ok("Open in Cover Designer carries the setup", hs.b === "hardcover" && hs.pages === 200 && hs.hash === "#cover-designer", JSON.stringify(hs));
ok("no page errors overall", errs.length === 0, errs.join(" | "));
fs.writeFileSync("/workspace/book-builder/e2e-results.txt", results.join("\n") + "\n");
await b.close(); console.log(fails ? "FAILED " + fails : "ALL PASS"); process.exit(fails ? 1 : 0);
