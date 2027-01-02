/* Live preview samples and print estimate. Run: node modules/planner/tests/preview.js */
const fs = require("fs"), path = require("path"), vm = require("vm");
const root = path.join(__dirname, "..", "..", "..");
let fails = 0;
const ok = (c, msg) => { console.log((c ? "  PASS " : "  FAIL ") + msg); if (!c) fails++; };
global.window = global;
global.CBB = {};
const load = (f) => vm.runInThisContext(fs.readFileSync(path.join(root, f), "utf8"), { filename: f });
["js/kdp.js", "modules/planner/js/dates.js", "modules/planner/js/layout.js", "modules/planner/js/preview.js"].forEach(load);
const plan = CBB.Planner.Layout.plan({ edition: "daily", year: 2027, weekStart: 1 });
const samples = CBB.Planner.Preview.samples(plan);
const labels = samples.map((s) => s.label);
["Title", "Year at a glance", "Month opener", "Colouring", "Month plans", "Week spread", "Daily page", "Week in review", "Back pages"].forEach((label) => {
  ok(labels.includes(label), "daily preview includes " + label);
});
ok(labels.includes("Week spread, right"), "daily preview includes the right-hand week page");
ok(plan.pages.length === 590, "daily plan stays 590 pages");
const est = CBB.Planner.Preview.estimate(590);
ok(Math.abs(est.cost - (1 + 0.012 * 590)) < 1e-9, "US estimate is $1.00 + $0.012 per page");
ok(est.spine > 1.3 && est.spine < 1.4, "590-page white spine is about 1.33 in");
const weekly = CBB.Planner.Layout.plan({ edition: "weekly", year: 2027, weekStart: 1 });
ok(!CBB.Planner.Preview.samples(weekly).some((s) => s.label === "Daily page"), "weekly preview omits the daily page");
console.log(fails ? "\nFAILED " + fails : "\nAll checks passed");
process.exit(fails ? 1 : 0);
