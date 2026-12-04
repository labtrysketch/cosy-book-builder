import { createRequire } from "node:module"; import fs from "node:fs"; import assert from "node:assert/strict";
const require = createRequire(import.meta.url);
global.window = {}; require("../../../js/kdp.js");
const C = require("../js/core.js"), K = window.CBB.KDP;
const dir = process.env.MANDALAS || "/workspace/mandalas/";
const m1 = C.measure(fs.readFileSync(dir + "botanical_mandala.svg", "utf8")); assert.deepEqual(m1.vb, [-440, -440, 880, 880]); assert.equal(m1.aspect, 1);
const m2 = C.measure(fs.readFileSync(dir + "botanical_mandala_chevrons.svg", "utf8")); assert.equal(m2.vb[2], 1066); assert(Math.abs(m2.w - 1066 / 96) < 1e-9);
assert.equal(C.measure('<svg width="2in" height="1in"><path/></svg>').vb[2], 192);
assert.equal(C.measure("<svg><path/></svg>"), null);
assert(["a10.svg", "a2.svg", "a1.svg"].sort(C.naturalCompare).join() === "a1.svg,a2.svg,a10.svg");
assert(!C.analyze(fs.readFileSync(dir + "botanical_mandala.svg", "utf8")).hasColour);
assert(C.analyze('<svg><path fill="#ff0000"/><image href="x"/></svg>').hasColour);
// geometry: 8.5x11, no bleed, 24 pages: inside 0.375, margin 0.5
const trim = K.trimById("8.5x11"), b = C.boxes(trim, false, 0, 24, 0.5, K);
assert.deepEqual([b.safe.x, b.safe.y, b.safe.w, b.safe.h], [0.5, 0.5, 7.5, 10]);
const bv = C.boxes(trim, true, 1, 24, 0.5, K); assert.equal(bv.trim.x, 0.125); assert.equal(bv.sheet.w, 8.625);
// fit a square art: limited by width (7.5)
const pl = C.place({ w: 5, h: 5 }, { fit: "fit" }, b); assert(Math.abs(pl.w - 7.5) < 1e-9 && Math.abs(pl.cx - 4.25) < 1e-9);
const pf = C.place({ w: 5, h: 5 }, { fit: "fill" }, b); assert(Math.abs(pf.h - 11) < 1e-9);
const pc = C.place({ w: 2, h: 3 }, { fit: "centre", rot: 90 }, b); assert.equal(pc.w, 2); assert.equal(pc.ew, 3);
// sequence
const pages = [1, 2, 3].map(i => ({ id: "p" + i, kind: "svg", back: null }));
let s = C.sequence(pages, { title: true, copyright: true, backs: true, pad: true });
assert.equal(s.length, 24); assert.deepEqual(s.slice(0, 5).map(x => x.type), ["title", "copyright", "art", "back", "art"]);
assert(s.filter(x => x.type === "art").every(x => x.recto));
s = C.sequence(pages, { title: true, copyright: false, backs: true, pad: false });
assert.deepEqual(s.map(x => x.type), ["title", "pad", "art", "back", "art", "back", "art", "back"]);
s = C.sequence(pages, { title: false, copyright: false, backs: false, pad: false }); assert.equal(s.length, 4);
assert.deepEqual(C.spreads(4), [[null, 0], [1, 2], [3, null]]);
console.log("core tests ok");
{ const r = C.rotated('<svg viewBox="0 0 200 100"><path d="M0 0"/></svg>', [0, 0, 200, 100], 90); assert.deepEqual(r.vb, [50, -50, 100, 200]); assert(r.text.includes('rotate(90 100 50)')); assert(r.text.endsWith('</g></svg>')); console.log("rotated ok"); }
assert.deepEqual(["botanical_mandala_slice.svg", "botanical_mandala.svg", "botanical_mandala_chevrons.svg"].sort(C.naturalCompare), ["botanical_mandala.svg", "botanical_mandala_chevrons.svg", "botanical_mandala_slice.svg"]);
console.log("sort ok");
