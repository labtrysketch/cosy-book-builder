import puppeteer from "puppeteer-core";
import fs from "fs";
const SHOT = "/workspace/book-builder/screenshots";
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (n, c, i = "") => { console.log((c ? "PASS " : "FAIL ") + n + (i ? " — " + i : "")); if (!c) fails++; };
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox"] });
const p = await b.newPage(); await p.setViewport({ width: 1600, height: 1000 });
const errs = []; p.on("pageerror", e => { errs.push(e.message); console.log("[pageerror]", e.message); }); p.on("dialog", d => d.accept());
await p.goto("http://localhost:8765/modules/cover/index.html#cover-designer", { waitUntil: "networkidle2" });
await p.evaluate(() => localStorage.clear()); await p.reload({ waitUntil: "networkidle2" }); await sleep(800);
const ev = fn => p.evaluate(fn);
// curved text + shadow + font change
const r = await p.evaluate(async () => {
  const D = window.CBB.__coverDesigner; const t = await D.addCurvedText();
  t.set({ text: "Curved cosy title", arc: 160 }); t.set("shadow", new fabric.Shadow({ color: "rgba(0,0,0,.5)", blur: 10, offsetX: 6, offsetY: 6 }));
  D.canvas.requestRenderAll(); D.commit(true);
  const j = D.snapshot(); const hasCurved = j.includes("curvedText");
  await D.undo(); await D.redo();
  const back = D.canvas.getObjects().find(o => o.type === "curvedText");
  return { w: Math.round(t.width), h: Math.round(t.height), hasCurved, restored: !!back, arc: back && back.arc, shadow: !!(back && back.shadow) };
});
ok("curved text saves, undo/redo restores arc + shadow", r.hasCurved && r.restored && r.arc === 160 && r.shadow, JSON.stringify(r));
// font picker UI: select the curved text, open picker, pick Pacifico
await p.evaluate(() => { const D = window.CBB.__coverDesigner; D.canvas.setActiveObject(D.canvas.getObjects().find(o => o.type === "curvedText")); D.emit("selection"); });
await p.click(".cvd-fontbtn"); await sleep(300);
await p.screenshot({ path: SHOT + "/cover-fontpicker.png" });
await p.click('.cvd-fontlist [data-f="Pacifico"]'); await sleep(1500);
const fam = await p.evaluate(() => window.CBB.__coverDesigner.canvas.getActiveObject().fontFamily);
ok("font picker changes the font", fam === "Pacifico", fam);
const loaded = await p.evaluate(() => document.fonts.check('40px "Pacifico"') && document.fonts.check('40px "Fredoka"'));
ok("Google fonts load (Pacifico, Fredoka)", loaded);
await p.screenshot({ path: SHOT + "/cover-curved.png" });
// textbox -> curved via UI, group/ungroup, lock, hide
const g = await p.evaluate(async () => {
  const D = window.CBB.__coverDesigner; const t = await D.addText("title"); const c = await D.toCurved(t);
  const a = await D.addShape("heart"), s2 = await D.addShape("star");
  D.toggleLock(s2); const locked = !s2.selectable; D.toggleLock(s2);
  D.toggleVisible(a); const hidden = !a.visible; D.toggleVisible(a);
  D.canvas.discardActiveObject(); const sel = new fabric.ActiveSelection([a, s2], { canvas: D.canvas }); D.canvas.setActiveObject(sel); D.group();
  const grp = D.canvas.getObjects().some(o => o.type === "group"); D.ungroup();
  return { curved: c.type, locked, hidden, grp };
});
ok("text -> curved, lock, hide, group", g.curved === "curvedText" && g.locked && g.hidden && g.grp, JSON.stringify(g));
// short book: spine text blocked
await p.evaluate(() => { const D = window.CBB.__coverDesigner; D.applySetup(Object.assign({}, D.setup, { pages: 60 })); }); await sleep(400);
await p.evaluate(async () => { await window.CBB.__coverDesigner.addSpineText(); }); await sleep(500);
const chk = await p.evaluate(() => window.CBB.__coverDesigner.lastChecks.map(x => x.level + ": " + x.text));
ok("spine text under 79 pages is flagged", chk.some(x => /rejected|at least 79/.test(x)), chk.filter(x => /79/.test(x)).join(" | "));
// hardcover hinge: text in hinge flagged
await p.evaluate(() => { const D = window.CBB.__coverDesigner; D.applySetup(Object.assign({}, D.setup, { binding: "hardcover", pages: 200 })); }); await sleep(400);
await p.evaluate(async () => { const D = window.CBB.__coverDesigner; const t = await D.addText("body"); const f = D.spec.front; t.set({ left: f.x * 300 + 20, top: 600, width: 500 }); t.setCoords(); D.commit(true); }); await sleep(500);
const chk2 = await p.evaluate(() => window.CBB.__coverDesigner.lastChecks.map(x => x.level + ": " + x.text));
ok("hardcover: text in the hinge area flagged", chk2.some(x => /front safe zone/.test(x)), chk2.find(x => /front safe/.test(x)));
// Drag/drop of an image onto the stage (simulated)
await p.evaluate(() => { const D = window.CBB.__coverDesigner; D.applySetup(Object.assign({}, D.setup, { binding: "paperback", pages: 120 })); }); await sleep(400);
await p.evaluate(async () => {
  const c = document.createElement("canvas"); c.width = 2048; c.height = 3072; const x = c.getContext("2d"); const g = x.createLinearGradient(0, 0, 2048, 3072); g.addColorStop(0, "#8EC5FF"); g.addColorStop(1, "#2C2A7A"); x.fillStyle = g; x.fillRect(0, 0, 2048, 3072);
  const blob = await new Promise(r => c.toBlob(r)); const file = new File([blob], "mj-2048x3072.png", { type: "image/png" });
  const dt = new DataTransfer(); dt.items.add(file);
  document.querySelector(".cvd-stage").dispatchEvent(new DragEvent("drop", { dataTransfer: dt, bubbles: true, cancelable: true }));
});
await sleep(1500);
const dp = await p.evaluate(() => { const D = window.CBB.__coverDesigner; const im = D.canvas.getObjects().find(o => o.type === "image"); return im && { dpi: Math.round(D.imageDpi(im)), target: im.data.target, name: im.data.name }; });
ok("drag-drop image onto front: 2048x3072 -> ~334 DPI", dp && dp.target === "front" && dp.dpi > 325 && dp.dpi < 345, JSON.stringify(dp));
await p.evaluate(() => window.CBB.__coverDesigner.fit()); await sleep(400);
await p.screenshot({ path: SHOT + "/cover-dropped.png" });
ok("no page errors", errs.length === 0, errs.join(" | "));
await b.close(); console.log(fails ? "FAILED" : "ALL PASS");
