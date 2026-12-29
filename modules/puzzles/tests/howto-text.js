/* How to Play text defaults. Run: node modules/puzzles/tests/howto-text.js */
const path = require("path");
const J = path.join(__dirname, "..");
for (const f of ["rng", "themes", "crossword-data", "render", "sudoku-core", "sudoku", "wordsearch", "maze", "crossword", "scramble", "cryptogram", "kakuro", "book"]) {
  require(path.join(J, "js", f + ".js"));
}
require(path.join(J, "js", "howto-text.js"));
const B = globalThis.CBBP.book, H = globalThis.CBBP.howToText;
let fails = 0;
const ok = (c, msg) => { console.log((c ? "  PASS " : "  FAIL ") + msg); if (!c) fails++; };

const sudoku = Object.assign(B.defaultConfig(), { seed: "cosy-4242" });
const words = Object.assign(B.defaultConfig(), {
  seed: "cosy-4242",
  sets: [{ type: "wordsearch", params: B.defaultParams("wordsearch"), count: 3, plan: "easy", perPage: 1, solPerPage: 3 }]
});
const sText = H.defaultText(sudoku);
const wText = H.defaultText(words);
ok(/# Sudoku/.test(sText) && /exactly one solution/.test(sText), "Sudoku default uses the Sudoku rules");
ok(/# Word Search/.test(wText) && /word bank/.test(wText) && !/# Sudoku/.test(wText), "Word search default uses word search rules, not Sudoku");
ok(H.COSY_WORDSEARCH.includes("Grab a cup of tea and settle in."), "cosy word search starter is present");
ok(H.COSY_WORDSEARCH.includes("Happy hunting!"), "cosy word search starter keeps the closing line");

const blank = Object.assign(B.defaultConfig(), { howToText: "" });
H.ensureDefault(blank);
ok(blank.howToText === H.defaultText(blank) && blank.howToEdited === false, "an empty box is filled with the default for this book");

const edited = Object.assign(B.defaultConfig(), { howToText: "My own Sudoku words", howToEdited: true, howToTypes: H.typeKey(B.defaultConfig()) });
edited.sets = words.sets;
ok(H.mismatch(edited) === true, "changing puzzle types after an edit raises a mismatch");
ok(edited.howToText === "My own Sudoku words", "an edit is not overwritten when the puzzle types change");

const fresh = Object.assign(B.defaultConfig(), { howToText: H.defaultText(B.defaultConfig()), howToEdited: false, howToTypes: H.typeKey(B.defaultConfig()) });
fresh.sets = words.sets;
H.ensureDefault(fresh);
ok(/word bank/.test(fresh.howToText) && !/# Sudoku/.test(fresh.howToText), "an unedited default updates when the puzzle types change");

(async () => {
  const a = await B.buildBook(JSON.parse(JSON.stringify(sudoku)), null);
  const b = await B.buildBook(JSON.parse(JSON.stringify(sudoku)), null);
  ok(JSON.stringify(a.puzzles[0].givens) === JSON.stringify(b.puzzles[0].givens), "same book code still rebuilds the same puzzles");
  console.log(fails ? "\nFAILED " + fails : "\nAll checks passed");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
