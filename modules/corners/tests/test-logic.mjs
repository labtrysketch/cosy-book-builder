import { createRequire } from "node:module"; import assert from "node:assert/strict";
const require = createRequire(import.meta.url);
global.window = {}; require("../../../js/kdp.js"); const SC = require("../../svgpages/js/core.js"), L = require("../js/logic.js"), K = window.CBB.KDP;
const pages = [1, 2, 3, 4, 5].map(i => ({ id: "p" + i, kind: "svg", back: null }));
const seq = SC.sequence(pages, { title: true, copyright: true, backs: true, pad: false });
assert.deepEqual(L.eligible(seq, "art"), [2, 4, 6, 8, 10]);
assert.equal(L.eligible(seq, "all")[0], 2);                          // front matter excluded
// frame index rules
const f = (k, n, o, s) => L.frameIndex(k, n, o, s);
assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map(k => f(k, 3, "loop", 1)), [0, 1, 2, 0, 1, 2, 0]);
assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map(k => f(k, 3, "pingpong", 1)), [0, 1, 2, 1, 0, 1, 2]);
assert.deepEqual([0, 1, 2, 3, 4].map(k => f(k, 3, "hold", 1)), [0, 1, 2, 2, 2]);
assert.deepEqual([0, 1, 2, 3, 4].map(k => f(k, 3, "stop", 1)), [0, 1, 2, -1, -1]);
assert.equal(f(0, 3, "loop", 2), 1); assert.equal(f(5, 1, "pingpong", 1), 0);
// numbers: art pages only, book numbering = 3,5,7,...
const st = L.merge({ numbers: { on: true } });
const nums = seq.map((s, i) => L.numberFor(seq, i, st.numbers));
assert.deepEqual(nums.slice(0, 7), [null, null, 3, null, 5, null, 7]);
st.numbers.count = "art"; assert.equal(L.numberFor(seq, 4, st.numbers), 2);
st.numbers.artOnly = false; st.numbers.count = "book"; assert.equal(L.numberFor(seq, 3, st.numbers), 4); assert.equal(L.numberFor(seq, 0, st.numbers), null);
// items stay inside the page and the KDP minimum margin
const trim = K.trimById("8x10"); st.numbers.artOnly = true; st.numbers.count = "book";
const frames = L.demoFrames(24); assert.equal(frames.length, 24); assert(frames.every(x => x.svg.includes("<svg")));
st.flip.on = true; st.flip.frames = frames;
for (const bleed of [false, true]) for (let i = 0; i < seq.length; i++) {
  const bx = SC.boxes(trim, bleed, i, seq.length, 0.5, K), it = L.items(seq, i, bx, st);
  for (const o of it) if (o.type === "svg") {
    assert(o.x >= bx.trim.x + 0.25 - 1e-9 && o.x + o.w <= bx.trim.x + bx.trim.w - 0.25 + 1e-9, "x in KDP margin");
    assert(o.y + o.h <= bx.trim.y + bx.trim.h - 0.25 + 1e-9, "y in KDP margin");
    if (bx.recto) assert(Math.abs(o.x + o.w - (bx.trim.x + bx.trim.w - 0.5)) < 1e-9);   // outer = right on right-hand pages
  } else assert(o.y <= bx.trim.y + bx.trim.h - 0.25);
}
const a = L.items(seq, 2, SC.boxes(trim, false, 2, 10, 0.5, K), st); assert.equal(a.length, 2); assert.equal(a[1].frame, 0);
const b = L.items(seq, 4, SC.boxes(trim, false, 4, 10, 0.5, K), st); assert.equal(b[1].frame, 1);
assert.equal(L.items(seq, 3, SC.boxes(trim, false, 3, 10, 0.5, K), st).length, 0);     // blank back: nothing
console.log("corners logic ok");
