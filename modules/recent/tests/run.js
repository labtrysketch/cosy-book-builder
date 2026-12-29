/* Recent + book-code identity. Run: node modules/recent/tests/run.js */
const fs = require("fs"), path = require("path"), vm = require("vm");
const root = path.join(__dirname, "..", "..", "..");
let fails = 0;
const ok = (c, msg) => { console.log((c ? "  PASS " : "  FAIL ") + msg); if (!c) fails++; };

const api = require(path.join(root, "api", "recent.js"));
const merged = api._test.mergeEntries(
  [{ id: "a", title: "One", createdAt: 1, updatedAt: 1 }],
  [{ id: "a", title: "One renamed", createdAt: 1, updatedAt: 5 }, { id: "b", title: "Two", createdAt: 2, updatedAt: 2 }]
);
ok(merged.length === 2, "merge keeps both entries and never drops history");
ok(merged.find(e => e.id === "a").title === "One renamed", "newer update wins for the same id");
const kept = api._test.mergeEntries(merged, [{ id: "a", deleted: true, updatedAt: 9 }]);
ok(kept.find(e => e.id === "a").deleted === true, "explicit delete is a tombstone, not an auto-wipe of the list");
ok(kept.length === 2, "delete does not remove the other entry");

const J = path.join(root, "modules", "puzzles");
for (const f of ["rng", "themes", "crossword-data", "render", "sudoku-core", "sudoku", "wordsearch", "maze", "crossword", "scramble", "cryptogram", "kakuro", "book"]) {
  require(path.join(J, "js", f + ".js"));
}
const B = globalThis.CBBP.book;
const cfg = Object.assign(B.defaultConfig(), {
  seed: "cosy-4242",
  title: "Recent Test",
  sets: [{ type: "sudoku", params: B.defaultParams("sudoku"), count: 3, plan: "easy", perPage: 1, solPerPage: 3 }]
});
(async () => {
  const a = await B.buildBook(JSON.parse(JSON.stringify(cfg)), null);
  const b = await B.buildBook(JSON.parse(JSON.stringify(cfg)), null);
  const same = a.puzzles.every((p, i) => JSON.stringify(p.givens) === JSON.stringify(b.puzzles[i].givens));
  ok(same, "same book code rebuilds identical Sudoku puzzles");
  const c = JSON.parse(JSON.stringify(cfg));
  c.seed = "cosy-9999";
  const d = await B.buildBook(c, null);
  ok(JSON.stringify(d.puzzles[0].givens) !== JSON.stringify(a.puzzles[0].givens), "a different book code makes different puzzles");
  console.log(fails ? "\nFAILED " + fails : "\nAll checks passed");
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
