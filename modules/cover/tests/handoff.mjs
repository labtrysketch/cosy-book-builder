import puppeteer from "puppeteer-core";
const BASE = process.env.BASE || "http://localhost:8765/";
const sleep = ms => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox"] });
const p = await b.newPage(); await p.setViewport({ width: 1500, height: 1000 });
let fails = 0; const ok = (n, c, i = "") => { console.log((c ? "PASS " : "FAIL ") + n + (i ? " — " + i : "")); if (!c) fails++; };
const errs = []; p.on("pageerror", e => { errs.push(e.message); console.log("[pageerror]", e.message); });
await p.goto(BASE + "index.html", { waitUntil: "networkidle2" }); await sleep(2500);
const click = async l => { await p.evaluate(l => [...document.querySelectorAll("#sideNav button")].find(b => b.textContent.includes(l)).click(), l); await sleep(1800); };
await click("Cover template");
ok("button + drop zone on Cover template page", await p.evaluate(() => !!document.querySelector("#ctOpenDesigner") && !!document.querySelector("#ctDrop")));
await p.screenshot({ path: "/workspace/book-builder/screenshots/cover-template-handoff.png" });
// button only
await p.click("#ctOpenDesigner"); await sleep(3500);
let st = await p.evaluate(() => { const d = window.CBB.__coverDesigner; return d && { pages: d.setup.pages, trim: d.setup.trimId, paper: d.setup.paper, imgs: d.canvas.getObjects().filter(o => o.type === "image").length }; });
ok("button opens designer", !!st, JSON.stringify(st));
// set up different project values then drop file
await click("Cover template");
await p.select("#ctPaper", "cream"); await sleep(300);
const input = await p.$("#ctFile"); await input.uploadFile("/workspace/book-builder/testdata/colouring/page-01.png"); await sleep(5000);
st = await p.evaluate(() => { const d = window.CBB.__coverDesigner; return d && { pages: d.setup.pages, trim: d.setup.trimId, paper: d.setup.paper, imgs: d.canvas.getObjects().filter(o => o.type === "image").map(o => o.data && o.data.target) }; });
console.log(JSON.stringify(st));
ok("paper carried over (cream)", st && st.paper === "bw-cream");
ok("image placed as front art", st && st.imgs.includes("front"));
await p.screenshot({ path: "/workspace/book-builder/screenshots/cover-handoff-designer.png" });
ok("no page errors", errs.length === 0);
await b.close(); console.log(fails ? "FAILED " + fails : "ALL PASS"); process.exit(fails ? 1 : 0);
