/* Save naming. Run: node modules/save/tests/run.js */
const fs = require("fs"), path = require("path"), vm = require("vm");
const root = path.join(__dirname, "..", "..", "..");
let fails = 0;
const ok = (c, msg) => { console.log((c ? "  PASS " : "  FAIL ") + msg); if (!c) fails++; };

const sandbox = {
  window: {},
  document: {
    body: { classList: { contains: () => false } },
    querySelector: () => null,
    createElement: () => ({ style: {}, setAttribute() {}, appendChild() {}, addEventListener() {}, click() {}, remove() {} }),
    head: { appendChild() {} }
  },
  navigator: { userAgent: "node", platform: "Linux", maxTouchPoints: 0 },
  Blob: class { constructor(parts) { this.parts = parts; } },
  File: class { constructor(parts, name) { this.parts = parts; this.name = name; } },
  URL: { createObjectURL: () => "blob:test", revokeObjectURL() {} },
  setTimeout: (fn) => fn(),
  console
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(root, "modules/save/save.js"), "utf8"), sandbox);
const Save = sandbox.CBB.Save;

const planner = {
  name: "Untitled book",
  trimId: "8.5x11",
  data: {
    planner: { edition: "weekly", year: 2027, weekStart: 0, themeId: "cosy-kawaii" },
    puzzles: { cfg: { seed: "cosy-1111", title: "Leftover puzzle title", sets: [] } },
    "book-wizard": { bookType: "planner" }
  }
};
const pInfo = Save.describe(planner);
ok(pInfo.kind === "planner", "planner book type wins over a leftover puzzle code");
ok(pInfo.title === "2027 Planner - Cosy Kawaii", "planner name is year plus theme");
ok(pInfo.code === "", "planner has no book code");
ok(pInfo.filename === "2027 Planner - Cosy Kawaii.json", "planner backup filename uses the readable name");
ok(Save.viewForProject(planner) === "planner", "loading a planner backup returns to Planner Maker");

const puzzle = {
  name: "Sweet Hearts",
  trimId: "8x10",
  data: {
    puzzles: { cfg: { seed: "cosy-4242", title: "Sweet Hearts", trimId: "8x10", sets: [{ type: "wordsearch", count: 12 }] } },
    "book-wizard": { bookType: "puzzles" },
    "book-save": { kind: "puzzles" }
  }
};
const zInfo = Save.describe(puzzle);
ok(zInfo.code === "cosy-4242", "puzzle books keep their book code");
ok(zInfo.filename === "Sweet Hearts - cosy-4242.json", "puzzle backup filename is title plus code");

const colour = {
  name: "Untitled book",
  data: { colouring: { front: { titleText: "Garden Cats" } }, "book-save": { kind: "colouring" } }
};
ok(Save.describe(colour).title === "Garden Cats", "colouring books use the book title");
ok(Save.describe(colour).code === "", "colouring books have no book code");

console.log(fails ? "\nFAILED " + fails : "\nAll checks passed");
process.exit(fails ? 1 : 0);
