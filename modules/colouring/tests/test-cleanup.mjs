import { createRequire } from "module";
const C = createRequire(import.meta.url)("../js/cleanup.js");
let fails = 0; const ok = (n, c, i = "") => { console.log((c ? "PASS " : "FAIL ") + n + (i ? " — " + i : "")); if (!c) fails++; };
const W = 400, H = 300;
function art(bg = 240, lineV = 110) {
  const g = new Uint8Array(W * H).fill(bg);
  for (let x = 40; x < 360; x++) for (let t = 0; t < 4; t++) { g[(100 + t) * W + x] = lineV; g[(200 + t) * W + x] = lineV; }
  for (let y = 100; y < 204; y++) for (let t = 0; t < 4; t++) { g[y * W + 40 + t] = lineV; g[y * W + 356 + t] = lineV; }
  return g;
}
const rnd = (() => { let s = 5; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
function addNoise(g) { // speckles (2-3 px) + paper noise
  let specks = 0;
  for (let i = 0; i < 60; i++) { const x = 5 + Math.floor(rnd() * (W - 10)), y = 5 + Math.floor(rnd() * 80); g[y * W + x] = 60; g[y * W + x + 1] = 70; specks++; }
  for (let i = 0; i < g.length; i++) if (g[i] > 200) g[i] = Math.max(0, Math.min(255, g[i] + Math.round((rnd() - 0.5) * 14)));
  return specks;
}
const speckCount = (g) => { let n = 0; for (let y = 0; y < 90; y++) for (let x = 0; x < W; x++) if (g[y * W + x] < 128) n++; return n; };

let g = art(); addNoise(g);
const before = speckCount(g);
const r = C.process(g.slice(), W, H, { despeckle: 6 }, 1);
ok("despeckle removes specks but not lines", speckCount(r.g) === 0 && before > 50 && r.g[101 * W + 200] < 60, `specks ${before} -> ${speckCount(r.g)}, line pixel ${r.g[101 * W + 200]}`);
ok("background becomes pure white", r.g[20 * W + 20] === 255 && r.g[150 * W + 200] === 255, "bg=" + r.g[150 * W + 200]);
ok("grey lines become near-black", r.g[102 * W + 100] <= 30, "line=" + r.g[102 * W + 100]);
const inkBase = C.ink(r.g);
const thick = C.process(g.slice(), W, H, { despeckle: 6, thick: 2 }, 1);
const thin = C.process(g.slice(), W, H, { despeckle: 6, thick: -1 }, 1);
ok("thickening adds ink, thinning removes ink", C.ink(thick.g) > inkBase * 1.4 && C.ink(thin.g) < inkBase * 0.8, `${(inkBase * 100).toFixed(2)}% -> thick ${(C.ink(thick.g) * 100).toFixed(2)}% / thin ${(C.ink(thin.g) * 100).toFixed(2)}%`);
// inverted art (white lines on black)
const inv = art(240, 110); C.invert(inv);
const ri = C.process(inv.slice(), W, H, {}, 1);
ok("white-on-black art is auto-inverted", ri.info.inverted && ri.g[20 * W + 20] === 255 && ri.g[101 * W + 200] < 60);
const rn = C.process(inv.slice(), W, H, { invert: "off" }, 1);
ok("invert off keeps it dark", !rn.info.inverted && C.ink(rn.g) > 0.5);
// uneven background (gradient) flattening
const grad = art(240, 100); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (grad[y * W + x] > 200) grad[y * W + x] = 235 - Math.round(x / W * 60);
const rg = C.process(grad.slice(), W, H, { flatten: true }, 1);
ok("flatten removes a grey gradient", rg.g[150 * W + 380] === 255 && rg.g[150 * W + 20] === 255, "right bg=" + rg.g[150 * W + 380]);
// greys mode keeps shading
const sh = art(240, 110); for (let y = 120; y < 180; y++) for (let x = 80; x < 300; x++) sh[y * W + x] = 150;
const rs = C.process(sh.slice(), W, H, { mode: "greys", black: 60, white: 225, flatten: false }, 1);
ok("greys mode keeps mid-tones", rs.g[150 * W + 150] > 40 && rs.g[150 * W + 150] < 200, "shade=" + rs.g[150 * W + 150]);
console.log(fails ? "FAILED " + fails : "ALL PASS"); process.exit(fails ? 1 : 0);
