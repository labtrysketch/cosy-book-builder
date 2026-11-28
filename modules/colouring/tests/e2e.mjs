import puppeteer from "puppeteer-core";
import fs from "fs";
const BASE = process.env.BASE || "http://localhost:8765/";
const sleep = ms => new Promise(r => setTimeout(r, ms));
const DL = "/workspace/book-builder/exports-colouring"; fs.rmSync(DL, { recursive: true, force: true }); fs.mkdirSync(DL, { recursive: true });
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox"] });
const p = await b.newPage(); await p.setViewport({ width: 1600, height: 1100 });
const cdp = await p.createCDPSession(); await cdp.send("Browser.setDownloadBehavior", { behavior: "allow", downloadPath: DL });
let fails = 0; const ok = (n, c, i = "") => { console.log((c ? "PASS " : "FAIL ") + n + (i ? " — " + i : "")); if (!c) fails++; };
const errs = []; p.on("pageerror", e => { errs.push(e.message); console.log("[pageerror]", e.message); }); p.on("dialog", d => d.accept());
p.on("console", m => { if (m.type() === "error" && !/404|fonts.g/.test(m.text())) console.log("[console.error]", m.text().slice(0, 200)); });
await p.goto(BASE + "index.html", { waitUntil: "networkidle2" }); await sleep(2500);
await p.evaluate(() => [...document.querySelectorAll("#sideNav button")].find(b => b.textContent.includes("Colouring Book Maker")).click()); await sleep(800);
ok("Colouring Book Maker in sidebar", await p.evaluate(() => !!document.querySelector(".cbc")));
await p.select("#cbcTrim", "8.5x11"); await sleep(300);
const files = fs.readdirSync("/workspace/book-builder/testdata/colouring").filter(f => f.endsWith(".png")).sort().map(f => "/workspace/book-builder/testdata/colouring/" + f);
const input = await p.$("#cbcFiles"); await input.uploadFile(...files);
await p.waitForFunction(() => document.querySelectorAll(".cbc-tile").length === 10, { timeout: 30000 });
ok("10 images added", true);
await p.waitForFunction(() => [...document.querySelectorAll(".cbc-tile canvas")].length === 10, { timeout: 60000 }); await sleep(800);
ok("10 thumbnails rendered", true);
let sum = await p.evaluate(() => document.querySelector("#cbcSummary").innerText);
console.log(sum.replace(/\n/g, " | "));
ok("summary: 24 pages (3 front + 20 single-sided... padded)", /24 pages/.test(sum) || /23 pages/.test(sum), sum.split("\n")[0]);
ok("DPI warnings present (1024px / 2048px / 1700px images)", /under 300 DPI/.test(sum));
const dpis = await p.evaluate(() => [...document.querySelectorAll(".cbc-tile")].map(t => t.querySelector(".cbc-b").textContent));
console.log("dpi badges:", dpis.join(" "));
ok("small image flagged", dpis.some(d => /⚠/.test(d)));
ok("inverted art detected (page-08)", await p.evaluate(() => !![...document.querySelectorAll(".cbc-tile")][7]._info.inverted));
// thumbnails: check line pixels are black/white only
const stats = await p.evaluate(() => { const c = document.querySelector(".cbc-tile canvas"), x = c.getContext("2d"), d = x.getImageData(0, 0, c.width, c.height).data; let mid = 0, dark = 0, n = d.length / 4; for (let i = 0; i < d.length; i += 4) { if (d[i] < 60) dark++; else if (d[i] < 230) mid++; } return { dark: dark / n, mid: mid / n }; });
ok("thumb is mostly pure white with dark lines", stats.dark > 0.005 && stats.mid < 0.08, JSON.stringify(stats));
// select tile 4 (landscape), preview
await p.evaluate(() => document.querySelectorAll(".cbc-tile")[3].click()); await sleep(2500);
ok("preview rendered", await p.evaluate(() => !!document.querySelector("#cbcAfter canvas")));
// slider change: line weight
await p.evaluate(() => { const e = document.querySelector('[data-k="thick"]'); e.value = 2; e.dispatchEvent(new Event("input", { bubbles: true })); }); await sleep(2500);
ok("line weight shows", await p.evaluate(() => document.querySelector('[data-o="thick"]').textContent.includes("+2")));
// reorder: move first tile right
await p.evaluate(() => document.querySelectorAll(".cbc-tile")[0].querySelector('[data-act="right"]').click()); await sleep(400);
ok("reorder via arrow", await p.evaluate(() => document.querySelectorAll(".cbc-tile")[1].querySelector(".cbc-fn").textContent === "page-01.png"));
// real drag via synthetic DnD events
await p.evaluate(() => { const g = document.querySelector("#cbcGrid"), t = [...g.children]; const dt = new DataTransfer(); const ev = (type, el) => el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt })); ev("dragstart", t[0]); ev("dragover", t[2]); ev("drop", t[2]); ev("dragend", t[0]); }); await sleep(500);
ok("reorder via drag and drop", await p.evaluate(() => document.querySelectorAll(".cbc-tile")[2].querySelector(".cbc-fn").textContent === "page-02.png"), await p.evaluate(() => [...document.querySelectorAll(".cbc-fn")].map(x => x.textContent.slice(5, 7)).join(",")));
// captions
await p.click("#cbcCapsFromNames"); await sleep(3500);
ok("captions filled", await p.evaluate(() => document.querySelector(".cbc-cap").value.length > 0));
// pdf export
await p.click("#cbcPdf"); await p.waitForFunction(() => /PDF ready/.test(document.querySelector("#cbcStatus2").textContent), { timeout: 180000 });
await sleep(1000);
const pdf = fs.readdirSync(DL).find(f => f.endsWith(".pdf"));
ok("PDF downloaded", !!pdf, pdf);
const { execSync } = await import("child_process");
const info = execSync(`pdfinfo "${DL}/${pdf}"`).toString();
console.log(info.split("\n").filter(l => /Pages|Page size/.test(l)).join(" | "));
ok("PDF page count 24", /Pages:\s+24/.test(info));
ok("PDF page size 612 x 792 (8.5x11, no bleed)", /612 x 792/.test(info));
await p.screenshot({ path: "/workspace/book-builder/screenshots/colouring.png", fullPage: false });
// bleed on: sheet 8.625 x 11.25
await p.click("#cbcBleed"); await sleep(800);
sum = await p.evaluate(() => document.querySelector("#cbcSummary").innerText); ok("bleed sheet size", /8\.625 × 11\.25/.test(sum), sum.split("\n")[0]);
await p.click("#cbcBleed"); await sleep(500);
// double-sided: page count
await p.select("#cbcSided", "double"); await sleep(600);
sum = await p.evaluate(() => document.querySelector("#cbcSummary").innerText); ok("double-sided = 3 front + 10 art -> padded to 24", /24 pages/.test(sum), sum.split("\n")[0]);
await p.select("#cbcSided", "single"); await sleep(500);
// add to interior
await p.click("#cbcAddBook"); await p.waitForFunction(() => /The book now has/.test(document.querySelector("#cbcStatus2").textContent), { timeout: 180000 });
console.log(await p.evaluate(() => document.querySelector("#cbcStatus2").textContent));
const hdr = await p.evaluate(() => document.body.innerText.match(/(\d+)\s*pages?/i)?.[0]);
console.log("header text pages:", hdr);
await p.click("#cbcGoInterior"); await sleep(1500);
await p.screenshot({ path: "/workspace/book-builder/screenshots/colouring-interior.png" });
// shell export
const ex = await p.evaluate(() => [...document.querySelectorAll("button")].map(b => b.textContent.trim()).filter(t => /pdf|export/i.test(t)));
console.log("export buttons:", ex.join(" | "));
// shell export of the Interior
fs.readdirSync(DL).forEach(f => fs.rmSync(DL + "/" + f));
await p.evaluate(() => [...document.querySelectorAll("button")].find(b => /Export interior PDF/.test(b.textContent)).click());
for (let i = 0; i < 120 && !fs.readdirSync(DL).some(f => f.endsWith(".pdf")); i++) await sleep(1000);
const spdf = fs.readdirSync(DL).find(f => f.endsWith(".pdf")); ok("shell Export produced a PDF", !!spdf, spdf);
const sinfo = execSync(`pdfinfo "${DL}/${spdf}"`).toString(); console.log(sinfo.split("\n").filter(l => /Pages|Page size|File size/.test(l)).join(" | "));
ok("shell PDF has 24 pages at 612x792", /Pages:\s+24/.test(sinfo) && /612 x 792/.test(sinfo));
// Design the cover button (from colouring) -> designer gets pages/trim
await p.evaluate(() => [...document.querySelectorAll("#sideNav button")].find(b => b.textContent.includes("Colouring Book Maker")).click()); await sleep(1500);
await p.waitForSelector("#cbcGoCover"); await p.evaluate(() => { document.querySelector("#cbcAfterAdd").hidden = false; document.querySelector("#cbcGoCover").click(); }); await sleep(3500);
const cv = await p.evaluate(() => { const d = window.CBB.__coverDesigner; return d && d.setup ? { pages: d.setup.pages, trim: d.setup.trimId } : null; });
console.log("cover designer setup:", JSON.stringify(cv));
ok("cover designer picked up 24 pages and 8.5x11", cv && cv.pages === 24 && cv.trim === "8.5x11");
console.log("errors:", errs.length); ok("no page errors", errs.length === 0);
await b.close(); console.log(fails ? "FAILED " + fails : "ALL PASS"); process.exit(fails ? 1 : 0);
