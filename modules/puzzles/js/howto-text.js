/* Puzzle Creator add-on: the How to Play box always shows the text that will print.
   Empty books are filled with the generated default for their puzzle types. The wording is saved
   in the Puzzle Creator config (cfg.howToText), so each book keeps its own text. Puzzle generation is unchanged. */
(function (root) {
  const NS = (root.CBBP = root.CBBP || {}), B = NS.book;
  if (!B || !NS.types) return;

  const COSY_WORDSEARCH = `# Word Search
Grab a cup of tea and settle in. Every word in the word bank is hidden somewhere in the letter grid, and each one appears exactly once.

Easy puzzles read across and down. Medium adds diagonals. Hard and Expert also hide words backwards, so look in every direction!

Circle or highlight each word as you find it, then tick it off the list.

Stuck on a sneaky one? The answer key is waiting at the back of the book. Happy hunting!`;

  const SUDOKU_PRESET = (NS.layoutExtras && NS.layoutExtras.SUDOKU_DEFAULT) || `# Sudoku
Fill every empty square so that each row, each column and each 3×3 box contains the numbers 1 to 9 exactly once.

Every puzzle has exactly one solution and can be solved with logic alone. No guessing needed!

# Tips
Start with the rows, columns or boxes that already have the most numbers.

Use a pencil for notes, and check your work as you go. Take your time and enjoy.

Answers are at the back of the book. Happy puzzling!`;

  function typeKey(cfg) {
    return (cfg.sets || []).map((s) => {
      const p = s.params || {};
      return [s.type, p.size || "", p.shape || "", p.dirs || "", p.largePrint ? "L" : ""].join(":");
    }).join("|");
  }
  function sectionLabel(s) {
    const t = NS.types[s.type];
    let label = t.label;
    if (s.type === "sudoku") label += ` (${s.params.size}×${s.params.size})`;
    if (s.type === "maze") label += s.params.shape === "circle" ? " (circular)" : " (rectangular)";
    return label;
  }
  function defaultText(cfg) {
    const secs = [], seen = new Set();
    for (const s of cfg.sets || []) {
      const key = s.type + JSON.stringify((s.params && (s.params.size || s.params.shape)) || "");
      if (seen.has(key)) continue;
      seen.add(key);
      const t = NS.types[s.type];
      if (!t || !t.howTo) continue;
      secs.push("# " + sectionLabel(s));
      t.howTo(s.params || {}).forEach((line) => { secs.push(line); secs.push(""); });
    }
    secs.push("# Difficulty");
    secs.push("Each puzzle page shows its level with stars: Easy, Medium, Hard or Expert.");
    secs.push("");
    secs.push("This book belongs to:");
    return secs.join("\n").replace(/\n+$/, "") + "\n";
  }
  function presetFor(type, cfg) {
    if (type === "wordsearch-cosy") return COSY_WORDSEARCH;
    if (type === "sudoku-card") return SUDOKU_PRESET;
    if (type === "book") return defaultText(cfg);
    const t = NS.types[type];
    if (!t) return defaultText(cfg);
    const sample = (cfg.sets || []).find((s) => s.type === type) || { type, params: B.defaultParams(type) };
    return "# " + sectionLabel(sample) + "\n" + t.howTo(sample.params || {}).join("\n\n") + "\n";
  }
  function textOf(cfg) { return String(cfg.howToText || ""); }
  function isBlank(cfg) { return !textOf(cfg).trim(); }

  function ensureDefault(cfg) {
    const key = typeKey(cfg);
    if (isBlank(cfg)) {
      cfg.howToText = defaultText(cfg);
      cfg.howToEdited = false;
      cfg.howToTypes = key;
      return true;
    }
    if (!cfg.howToTypes) cfg.howToTypes = key;
    if (!cfg.howToEdited && cfg.howToTypes !== key) {
      cfg.howToText = defaultText(cfg);
      cfg.howToTypes = key;
      return true;
    }
    return false;
  }

  function mismatch(cfg) {
    if (!cfg.howToEdited) return false;
    return !!(cfg.howToTypes && cfg.howToTypes !== typeKey(cfg));
  }

  NS.howToText = { defaultText, typeKey, COSY_WORDSEARCH, ensureDefault, mismatch, presetFor };
  if (!NS.ui || !NS.ui.mount) return;
  const origMount = NS.ui.mount;
  NS.ui.mount = function (container, ctx) {
    origMount(container, ctx);
    const L = NS.ui.live; if (!L) return;
    const root = L.root, cfg = L.cfg;
    const card = root.querySelector("#pz_howToCard");
    const ta = root.querySelector("#pz_howToText");
    if (!card || !ta || card.querySelector("#pz_howToReset")) return;

    ensureDefault(cfg);
    ta.value = cfg.howToText;
    ta.placeholder = "";
    const hint = card.querySelector(".pz-hint");
    if (hint) hint.textContent = "This is the How to Play text that will print. Leave a blank line between paragraphs. Start a line with # to make a heading. Long text flows onto more pages.";

    const bar = document.createElement("div");
    bar.id = "pz_howToTools";
    bar.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;align-items:center";
    bar.innerHTML = `<label style="display:flex;gap:6px;align-items:center;font-weight:700">Starter
        <select id="pz_howToPreset">
          <option value="">Choose a starter…</option>
          <option value="book">Default for these puzzle types</option>
          <option value="wordsearch-cosy">Cosy word search</option>
          <option value="sudoku-card">Sudoku</option>
          <option value="wordsearch">Word search rules</option>
          <option value="maze">Maze</option>
          <option value="crossword">Crossword</option>
          <option value="scramble">Word scramble</option>
          <option value="cryptogram">Cryptogram</option>
          <option value="kakuro">Kakuro</option>
        </select></label>
      <button type="button" class="pz-btn pz-ghost" id="pz_howToReset">Reset to default for these puzzle types</button>
      <button type="button" class="pz-btn pz-ghost" id="pz_howToPreview">Preview How to Play page</button>`;
    const oldBtns = card.querySelector("#pz_howToSudoku") && card.querySelector("#pz_howToSudoku").parentElement;
    if (oldBtns) oldBtns.after(bar); else card.appendChild(bar);

    const warn = document.createElement("p");
    warn.id = "pz_howToWarn";
    warn.className = "pz-hint";
    warn.hidden = true;
    warn.innerHTML = `This How to Play text may not match the puzzle types in this book. <button type="button" class="pz-btn pz-link" id="pz_howToWarnReset">Reset to default for these puzzle types</button>`;
    bar.after(warn);

    function syncWarn() {
      warn.hidden = !mismatch(cfg);
    }
    function syncTypeControls() {
      const s = (L.cfg.sets && L.cfg.sets[L.sel]) || (L.cfg.sets && L.cfg.sets[0]) || {};
      const type = s.type;
      const sudokuBtn = card.querySelector("#pz_howToSudoku");
      if (sudokuBtn) sudokuBtn.hidden = type !== "sudoku";
      const sel = bar.querySelector("#pz_howToPreset");
      if (sel) Array.from(sel.options).forEach((o) => {
        if (!o.value || o.value === "book") { o.hidden = false; return; }
        if (o.value === "wordsearch-cosy" || o.value === "wordsearch") o.hidden = type !== "wordsearch";
        else if (o.value === "sudoku-card") o.hidden = type !== "sudoku";
        else o.hidden = o.value !== type;
      });
    }
    function applyText(text, edited) {
      cfg.howToText = text;
      cfg.howToEdited = !!edited;
      cfg.howToTypes = typeKey(cfg);
      ta.value = text;
      syncWarn();
      L.changed(false);
    }
    function resetDefault() { applyText(defaultText(cfg), false); }

    ta.addEventListener("input", () => {
      cfg.howToText = ta.value;
      cfg.howToEdited = true;
      if (!cfg.howToTypes) cfg.howToTypes = typeKey(cfg);
      syncWarn();
    });
    bar.querySelector("#pz_howToReset").onclick = resetDefault;
    warn.querySelector("#pz_howToWarnReset").onclick = resetDefault;
    bar.querySelector("#pz_howToPreset").onchange = (e) => {
      const v = e.target.value; e.target.value = "";
      if (!v) return;
      applyText(presetFor(v, cfg), v !== "book");
    };
    const sudokuBtn = card.querySelector("#pz_howToSudoku");
    if (sudokuBtn) sudokuBtn.addEventListener("click", () => {
      cfg.howToEdited = true;
      cfg.howToTypes = typeKey(cfg);
      cfg.howToText = ta.value;
      syncWarn();
    });
    const clearBtn = card.querySelector("#pz_howToClear");
    if (clearBtn) clearBtn.addEventListener("click", () => { setTimeout(resetDefault, 0); });

    function jumpPreview() {
      const sel = root.querySelector("#pz_pSel");
      const spread = root.querySelector('.pz-vtoggle button[data-v="spread"]');
      const scroll = root.querySelector('.pz-vtoggle button[data-v="scroll"]');
      if (cfg.previewView !== "spread" && spread) spread.click();
      setTimeout(() => {
        if (!sel) return;
        const opt = Array.from(sel.options).find((o) => /how to play/i.test(o.textContent));
        if (!opt) return;
        sel.value = opt.value;
        sel.dispatchEvent(new Event("change", { bubbles: true }));
        if (scroll && cfg.previewView === "scroll") { /* stay on the page she was viewing */ }
      }, 500);
    }
    bar.querySelector("#pz_howToPreview").onclick = jumpPreview;

    let lastKey = typeKey(cfg);
    const watch = setInterval(() => {
      if (!document.body.contains(card)) return clearInterval(watch);
      const key = typeKey(L.cfg);
      if (key !== lastKey) {
        lastKey = key;
        if (!L.cfg.howToEdited) {
          L.cfg.howToText = defaultText(L.cfg);
          L.cfg.howToTypes = key;
          if (document.activeElement !== ta) ta.value = L.cfg.howToText;
          L.changed(false);
        }
        syncWarn();
      } else if (document.activeElement !== ta && ta.value !== (L.cfg.howToText || "")) {
        ta.value = L.cfg.howToText || "";
      }
      syncWarn();
      syncTypeControls();
    }, 700);
    root.addEventListener("click", () => setTimeout(syncTypeControls, 0));

    syncWarn();
    syncTypeControls();
    L.changed(false);
  };

})(typeof window !== "undefined" ? window : globalThis);
