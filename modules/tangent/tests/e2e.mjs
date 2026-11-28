import puppeteer from "puppeteer-core"; import fs from "fs"; import { execSync } from "child_process";
const BASE = process.env.BASE || "http://localhost:8765/";
const sleep = ms => new Promise(r => setTimeout(r, ms));
const DIR = "/workspace/book-builder/testdata/tangent/", DL = "/workspace/book-builder/exports-tangent";
fs.rmSync(DL, { recursive: true, force: true }); fs.mkdirSync(DL, { recursive: true });
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox"] });
const p = await b.newPage(); await p.setViewport({ width: 1500, height: 1100 });
const cdp = await p.createCDPSession(); await cdp.send("Browser.setDownloadBehavior", { behavior: "allow", downloadPath: DL });
let fails = 0; const ok = (n, c, i = "") => { console.log((c ? "PASS " : "FAIL ") + n + (i ? " — " + i : "")); if (!c) fails++; };
const errs = []; p.on("pageerror", e => { errs.push(e.message); console.log("[pageerror]", e.message); }); p.on("dialog", d => d.accept());
p.on("console", m => { if (m.type() === "error" && !/404|fonts.g/.test(m.text())) console.log("[console.error]", m.text().slice(0, 200)); });
const nav = async l => { await p.evaluate(l => [...document.querySelectorAll("#sideNav button")].find(b => b.textContent.includes(l)).click(), l); await sleep(1500); };
await p.goto(BASE + "index.html", { waitUntil: "networkidle2" }); await sleep(2500);
await nav("Tangent Library");
ok("Tangent Library in sidebar", await p.evaluate(() => !!document.querySelector(".tl")));
const all = fs.readdirSync(DIR).map(f => DIR + f);
await (await p.$("#tlFiles")).uploadFile(...all);
await p.waitForFunction(() => document.querySelectorAll(".tl-card").length === 7, { timeout: 60000 });
ok("7 PDFs read into the library", true);
const st = await p.evaluate(() => document.querySelector("#tlStatus").textContent); console.log(st);
ok("zip and txt skipped with a message", /skipped/.test(st));
const cards = await p.evaluate(() => [...document.querySelectorAll(".tl-card")].map(c => c.querySelector(".tl-name").textContent + " | " + [...c.querySelectorAll(".tl-b")].map(x => x.textContent).join(" / ")));
console.log(cards.join("\n"));
const has = s => cards.some(c => c.includes(s));
ok("Lined Journal 6 × 9 in no bleed 100 pages", has("Lined Journal | 6 × 9 in / no bleed / 100 pages"));
ok("Lined Journal 6x9 with bleed detected", has("Lined Journal | 6 × 9 in / with bleed / 100 pages"));
ok("Dot Grid 8.5x11 with bleed detected", has("Dot Grid | 8.5 × 11 in / with bleed / 50 pages"));
ok("Cornell Notes 5.5x8.5", has("Cornell Notes | 5.5 × 8.5 in / no bleed / 50 pages"));
ok("custom size flagged", has("Custom 7.2 × 9.9 in"));
ok("names tidied from file names", has("Weird |") && has("Dot Grid |"));
// filter
await p.select("#tlTrim", "6x9"); await sleep(300);
ok("filter by trim 6x9 -> 3 templates", await p.evaluate(() => document.querySelectorAll(".tl-card").length) === 3);
await p.select("#tlBleed", "yes"); await sleep(300);
ok("filter 6x9 + with bleed -> 1", await p.evaluate(() => document.querySelectorAll(".tl-card").length) === 1);
await p.select("#tlBleed", "all");
// the project is 6x9 by default
const proj = () => p.evaluate(() => { const m = window.__tlDebug(); return { trim: m.project.trimId, bleed: m.project.bleed, pages: window.CBB.Builder.pageCount(m.project.sections), secs: m.project.sections.length }; });
console.log("project:", JSON.stringify(await proj()));
const addCard = async (name, trimTxt, fn) => { await p.evaluate((name, trimTxt) => { const c = [...document.querySelectorAll(".tl-card")].find(c => c.querySelector(".tl-name").textContent === name && c.innerText.includes(trimTxt)); c.querySelector('[data-act="add"]').click(); }, name, trimTxt); await sleep(500); if (fn) await fn(); };
const doAdd = async () => { await p.click("#tlDoAdd"); await p.waitForFunction(() => /Your book now has/.test(document.querySelector("#tlAddStatus").textContent) || /Could not add/.test(document.querySelector("#tlAddStatus").textContent), { timeout: 240000 }); return p.evaluate(() => document.querySelector("#tlAddStatus").textContent); };
// 1: lined no-bleed all 100
await p.select("#tlTrim", "6x9"); await sleep(200);
await addCard("Lined Journal", "no bleed", async () => {
  ok("matching template shows a green match", await p.evaluate(() => document.querySelector(".tl-mm-box").classList.contains("ok")));
});
let t0 = Date.now(); let msg = await doAdd(); console.log(msg, ((Date.now() - t0) / 1000).toFixed(1) + "s");
let pr = await proj(); ok("100 lined pages added", pr.pages === 100, JSON.stringify(pr));
// 2: dot grid 6x9, pages 1-20 at the end
await addCard("Dot Grid", "6 × 9", async () => { await p.$eval("#tlTo", e => { e.value = 20; e.dispatchEvent(new Event("input", { bubbles: true })); }); });
msg = await doAdd(); pr = await proj(); ok("mixed book: 100 lined + 20 dot = 120 pages", pr.pages === 120, JSON.stringify(pr));
const mix = await p.evaluate(() => document.querySelector("#tlMix").innerText.replace(/\n/g, " ")); console.log(mix);
ok("mix summary lists both templates", /Lined Journal\s*100/.test(mix) && /Dot Grid\s*20/.test(mix));
// 3: bleed template into non-bleed book (bleed differs, trim same) pages 1-4
await p.$eval("#tlSearch", e => { e.value = ""; });
await addCard("Lined Journal", "with bleed", async () => {
  const mm = await p.evaluate(() => document.querySelector(".tl-mm-box").innerText); console.log("warning:", mm.split("\n")[0]);
  ok("bleed mismatch warned", /bleed/i.test(mm) && await p.evaluate(() => document.querySelector(".tl-mm-box").classList.contains("warn")));
  await p.$eval("#tlTo", e => { e.value = 4; e.dispatchEvent(new Event("input", { bubbles: true })); });
});
msg = await doAdd(); pr = await proj(); ok("4 more pages added -> 124", pr.pages === 124, JSON.stringify(pr));
// examine rendered images: size and edge colours
const img = await p.evaluate(async () => {
  const m = window.__tlDebug(), secs = m.project.sections, out = [];
  const idxs = [0, secs.length - 4, secs.length - 3, secs.length - 2, secs.length - 1].filter(i => i >= 0);
  const probe = secs.slice(-4).concat(secs.slice(0, 2));
  for (const s of probe) {
    const im = new Image(); await new Promise(r => { im.onload = r; im.src = s.image; });
    const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const x = c.getContext("2d"); x.drawImage(im, 0, 0);
    const px = (X, Y) => Array.from(x.getImageData(X, Y, 1, 1).data.slice(0, 3));
    out.push({ name: s.imageName, count: s.count, w: im.width, h: im.height, left: px(3, 900), right: px(im.width - 4, 900), midTop: px(900, 3), stripeRightFrom: px(im.width - 10, 900), stripeLeft: px(10, 900), pink: px(im.width - 1, 5) });
  }
  return out;
});
console.log(JSON.stringify(img.map(i => [i.name, i.count, i.w + "x" + i.h, "L" + i.left, "R" + i.right])));
const lastFour = img.slice(0, 4);
ok("bleed pages were cropped to 1800 x 2700 (6x9 @300)", lastFour.every(i => i.w === 1800 && i.h === 2700), lastFour.map(i => i.w + "x" + i.h).join(" "));
const blue = c => c[2] > 200 && c[0] < 80, pinkish = c => c[0] > 240 && c[1] < 230 && c[2] < 240 && c[1] > 150;
ok("recto page (1): outer stripe at right edge, no pink", blue(lastFour[0].right) && !pinkish(lastFour[0].pink) && !pinkish(lastFour[0].left), "R=" + lastFour[0].right);
ok("verso page (2): outer stripe at LEFT edge, no pink", blue(lastFour[1].left), "L=" + lastFour[1].left);
ok("recto page (3) stripe right", blue(lastFour[2].right)); ok("verso page (4) stripe left", blue(lastFour[3].left));
// 4: trim mismatch -> warn red, offer switch
await p.select("#tlTrim", "all");
await addCard("Dot Grid", "8.5 × 11 in", async () => {
  const el = await p.evaluate(() => ({ cls: document.querySelector(".tl-mm-box").className, txt: document.querySelector(".tl-mm-box").innerText }));
  console.log("trim warning:", el.txt.split("\n")[0]);
  ok("trim mismatch gives red warning", /bad/.test(el.cls) && /8\.5 × 11/.test(el.txt));
  ok("offers switch-my-book option", /Switch my book to 8\.5 × 11/.test(el.txt));
  await p.click('input[name="tlChoice"][value="switch"]'); await p.$eval("#tlTo", e => { e.value = 6; e.dispatchEvent(new Event("input", { bubbles: true })); });
});
msg = await doAdd(); pr = await proj(); ok("switching changed the book to 8.5x11 and added 6 pages", pr.trim === "8.5x11" && pr.pages === 130, JSON.stringify(pr));
// 5: custom size scale with letterbox
await addCard("Weird", "7.2", async () => { const t = await p.evaluate(() => document.querySelector(".tl-mm-box").innerText); ok("custom size warned", /isn.t a standard KDP trim/.test(t), t.split("\n")[0]); await p.$eval("#tlTo", e => { e.value = 2; e.dispatchEvent(new Event("input", { bubbles: true })); }); });
msg = await doAdd(); pr = await proj(); ok("custom pages scaled in (132)", pr.pages === 132, JSON.stringify(pr));
await p.evaluate(() => { document.querySelector(".tl-hero").scrollIntoView(); }); await p.screenshot({ path: "/workspace/book-builder/screenshots/tangent.png" });
// 6: parity: add at position that starts on a left page
const before = await proj();
await p.select("#tlTrim", "all");
await addCard("Cornell Notes", "5.5", async () => { /* trim mismatch, keep as scale */ await p.$eval("#tlTo", e => { e.value = 1; e.dispatchEvent(new Event("input", { bubbles: true })); }); });
const pos = await p.evaluate(() => [...document.querySelectorAll("#tlPos option")].length); console.log("position options:", pos);
// move to after section 1 (1 page)? sections[0] count 100 => starts page 101 (right)
await p.select("#tlPos", "after:0"); await sleep(200);
console.log(await p.evaluate(() => document.querySelector("#tlWhere").innerText));
await p.click("#tlCancel");
// 6b: no-bleed template into a book WITH bleed (white edge added), left-hand start pad
await p.evaluate(() => { const m = window.__tlDebug(); m.project.sections.length = 0; m.project.trimId = "6x9"; m.project.bleed = true; m.api.changed(); });
await nav("Interior"); await nav("Tangent Library");
await addCard("Lined Journal", "no bleed", async () => {
  const t = await p.evaluate(() => document.querySelector(".tl-mm-box").innerText); console.log("warning:", t.split("\n")[0]);
  ok("no-bleed into bleed book warns white edge will be added", /White edge will be added/.test(t));
  await p.$eval("#tlTo", e => { e.value = 2; e.dispatchEvent(new Event("input", { bubbles: true })); });
});
msg = await doAdd(); pr = await proj(); ok("2 pages in bleed book", pr.pages === 2 && pr.bleed === true, JSON.stringify(pr));
const bi = await p.evaluate(async () => {
  const secs = window.__tlDebug().project.sections, out = [];
  for (const s of secs) { const im = new Image(); await new Promise(r => { im.onload = r; im.src = s.image; });
    const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const x = c.getContext("2d"); x.drawImage(im, 0, 0);
    const px = (X, Y) => Array.from(x.getImageData(X, Y, 1, 1).data.slice(0, 3));
    out.push({ w: im.width, h: im.height, stripeRect: px(1794 - 6, 1000), stripeRight: px(1795, 1000), bleedRight: px(im.width - 3, 1000), stripeLeftVerso: px(45, 1000), left3: px(3, 1000) }); }
  return out;
});
console.log(JSON.stringify(bi));
ok("bleed-book sheet is 1838 x 2775 (6.125 x 9.25 @300)", bi.every(i => i.w === 1838 && i.h === 2775));
ok("recto: stripe sits at trim edge (x~1794-1800), white bleed to its right", bi[0].stripeRight[2] > 200 && bi[0].stripeRight[0] < 80 && bi[0].bleedRight.every(v => v > 250), JSON.stringify(bi[0]));
ok("verso: white 0.125in pad on the left, stripe starts after it", bi[1].left3.every(v => v > 250) && bi[1].stripeLeftVerso[2] > 200 && bi[1].stripeLeftVerso[0] < 80, JSON.stringify(bi[1]));
// left-hand start: add 1 page after the 1st page (starts page 2) with right-hand option on -> blank pad
await addCard("Dot Grid", "6 × 9", async () => { await p.$eval("#tlTo", e => { e.value = 2; e.dispatchEvent(new Event("input", { bubbles: true })); }); await p.select("#tlPos", "after:0"); });
console.log(await p.evaluate(() => document.querySelector("#tlWhere").innerText));
msg = await doAdd(); pr = await proj();
ok("blank page padded in so dot grid starts on right-hand page (2 + 1 pad + 2 = 5, then odd tail ok)", pr.pages === 5, JSON.stringify(pr));
const kinds = await p.evaluate(() => window.__tlDebug().project.sections.map(s => s.type + (s.opts && s.opts.pad ? "(pad)" : "") + "x" + s.count).join(","));
console.log("sections:", kinds);
ok("section order: lined, pad, dot, dot, lined(2nd)", /^imported/.test(kinds) && /blank\(pad\)/.test(kinds));
await sleep(3000);
// 7: persistence after reload
await p.reload({ waitUntil: "networkidle2" }); await sleep(2500); await nav("Tangent Library");
ok("library persists after reload (7 templates)", await p.evaluate(() => document.querySelectorAll(".tl-card").length) === 7);
ok("book mix persists after reload", /Lined Journal/.test(await p.evaluate(() => document.querySelector("#tlMix").innerText)));
// 8: shell export
await nav("Interior");
await p.evaluate(() => [...document.querySelectorAll("button")].find(b => /Export interior PDF/.test(b.textContent)).click());
for (let i = 0; i < 300 && !fs.readdirSync(DL).some(f => f.endsWith(".pdf")); i++) await sleep(1000);
const pdf = fs.readdirSync(DL).find(f => f.endsWith(".pdf")); ok("shell export made a PDF", !!pdf, pdf);
const info = execSync(`pdfinfo "${DL}/${pdf}"`).toString(); console.log(info.split("\n").filter(l => /Pages|Page size|File size/.test(l)).join(" | "));
ok("export page count matches the book (5)", /Pages:\s+5/.test(info));
ok("export page size 441 x 666 pts (6x9 + bleed 6.125 x 9.25)", /441 x 666/.test(info));
console.log("errors:", errs.length); ok("no page errors", errs.length === 0);
await b.close(); console.log(fails ? "FAILED " + fails : "ALL PASS"); process.exit(fails ? 1 : 0);
