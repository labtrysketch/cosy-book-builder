/* Node check + sample files: node modules/planner/tests/generate.mjs [outDir]
   Builds both editions + covers with Cosy Kawaii, checks page counts, dates and margins (no drawing outside the safe box). */
import fs from "node:fs"; import path from "node:path"; import vm from "node:vm"; import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../../..");
const out = process.argv[2] || "/tmp/planner-out"; fs.mkdirSync(out, { recursive: true });
globalThis.window = globalThis; globalThis.CBB = {};
globalThis.jspdf = require(path.join(root, "vendor/jspdf.umd.min.js"));
const load = f => vm.runInThisContext(fs.readFileSync(path.join(root, f), "utf8"), { filename: f });
["js/kdp.js", "modules/planner/js/svgpath.js", "modules/planner/js/dates.js", "modules/planner/js/painters.js", "modules/planner/js/themes.js",
 "modules/planner/js/layout.js", "modules/planner/js/build.js", "modules/planner/themes/cosy-kawaii/pack.js", "modules/planner/themes/christmas/pack.js"].forEach(load);
const P = CBB.Planner, D = P.Dates, year = 2027;
const assert = (c, m) => { if (!c) { console.error("FAIL:", m); process.exitCode = 1; } else console.log("ok:", m); };
assert(D.DAYS[D.D(2027, 0, 1).getUTCDay()] === "Friday", "Jan 1 2027 is a Friday");
const result = {};
for (const edition of ["weekly", "daily"]) {
  const r = P.Build.interior({ edition, year, themeId: process.env.THEME || "cosy-kawaii", check: true });
  const days = r.plan.pages.filter(p => p.type === "day");
  assert(r.pages % 2 === 0 && r.pages <= 828, `${edition}: ${r.pages} pages, even and ≤ 828`);
  assert(edition === "weekly" ? days.length === 0 : days.length === 365 && D.long(days[0].date) === "January 1, 2027" && D.long(days[364].date) === "December 31, 2027", `${edition}: ${days.length} daily pages`);
  assert(r.issues.length === 0, `${edition}: nothing outside margins (${r.issues.length} issues)` + (r.issues.length ? " " + JSON.stringify(r.issues.slice(0, 5)) : ""));
  const at = (type, parity) => r.plan.pages.every((p, i) => p.type !== type || i % 2 === parity);
  assert(at("colouring", 0) && r.plan.pages.filter(p => p.type === "colouring").length === 12, `${edition}: 12 colouring pages, all on right-hand pages`);
  assert(at("monthGrid", 1), `${edition}: every month spread opens on a left page`);
  assert(r.plan.pages.every((p, i) => p.type !== "weekLeft" || i % 2 === 1), `${edition}: every week spread opens on a left page`);
  const f = path.join(out, `cozy-kawaii-2027-${edition}-interior-${r.pages}p.pdf`);
  fs.writeFileSync(f, Buffer.from(r.doc.output("arraybuffer")));
  const c = P.Build.cover({ edition, year, themeId: process.env.THEME || "cosy-kawaii", pages: r.pages, weeks: r.plan.weeks.length });
  const cf = path.join(out, `cozy-kawaii-2027-${edition}-cover-${r.pages}p.pdf`);
  fs.writeFileSync(cf, Buffer.from(c.doc.output("arraybuffer")));
  result[edition] = { interior: f, pages: r.pages, gutterIn: r.inside, cover: cf, coverIn: [c.size.w.toFixed(4), c.size.h.toFixed(3)], spineIn: c.size.spine.toFixed(4), spineText: c.spineText, weeks: r.plan.weeks.length };
}
console.log(JSON.stringify(result, null, 1));
