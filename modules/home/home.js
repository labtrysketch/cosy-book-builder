/* Calm start screen and the six tool menus: File stays in Recent; this module adds
   Start, Research, Create, Puzzles, and Listing. Every registered tool stays reachable. */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  const PUZZLES = [
    ["sudoku", "Sudoku"],
    ["wordsearch", "Word Search"],
    ["maze", "Maze"],
    ["crossword", "Crossword"],
    ["scramble", "Word Scramble"],
    ["cryptogram", "Cryptogram"],
    ["kakuro", "Kakuro"]
  ];
  const PLACED = new Set();

  function css() {
    if (document.querySelector('link[href="modules/home/home.css"]')) return;
    const l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = "modules/home/home.css";
    document.head.appendChild(l);
  }

  function classic() {
    try { return localStorage.getItem("cbb.studio.classic") === "1"; } catch (e) { return false; }
  }

  function open(id) {
    if (CBB.show) CBB.show(id);
  }

  function openPuzzle(type) {
    open("puzzles");
    setTimeout(() => {
      const tile = document.querySelector('.pz-tile[data-t="' + type + '"], .st-type[data-ptype="' + type + '"]');
      if (tile) tile.click();
    }, 450);
  }

  function bookCode() {
    const p = CBB.getProject && CBB.getProject();
    const cfg = p && p.data && p.data.puzzles && p.data.puzzles.cfg;
    return (cfg && cfg.seed) || "";
  }

  function item(id, label, run) {
    PLACED.add(id);
    return { id, label, run };
  }

  function moduleItems(section, skip) {
    const list = CBB.listModules ? CBB.listModules(section) : [];
    return list.filter((m) => !skip || !skip.has(m.id)).map((m) => item(m.id, m.label, () => open(m.id)));
  }

  function menus() {
    PLACED.clear();
    const file = null;
    const startItems = [
      item("home", "Home", () => open("home")),
      item("new-book", "Start a new book", () => {
        const b = document.getElementById("newProj");
        if (b) b.click();
        open("home");
      }),
      item("recent-home", "Recent books", () => { if (CBB.Recent && CBB.Recent.show) CBB.Recent.show(); }),
      item("book-code", "Book code", () => {
        const code = bookCode();
        if (!code) { if (CBB.toast) CBB.toast("This book has no book code."); return; }
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(() => CBB.toast && CBB.toast("Book code copied: " + code)).catch(() => CBB.toast && CBB.toast(code));
        else if (CBB.toast) CBB.toast(code);
      }),
      item("book-wizard", "Book Wizard", () => open("book-wizard")),
      item("studio", "Studio view", () => { try { localStorage.setItem("cbb.studio.classic", "0"); } catch (e) {} open("studio"); }),
      item("classic", "Classic view", () => { try { localStorage.setItem("cbb.studio.classic", "1"); } catch (e) {} open("home"); }),
      item("interior", "Interior templates", () => open("interior")),
      item("help-recent", "Getting started", () => {
        const helpBtn = document.querySelector('.cmb-item[data-id="help"]');
        if (CBB.Recent && CBB.Recent.show) {
          /* Help text lives with Recent; open the same panel from the old Help action if present. */
        }
        if (CBB.toast) CBB.toast("Use Start a new book, then pick a maker from Create or Puzzles. Save keeps the book in Recent.");
      })
    ];
    const research = moduleItems("research");
    const createSkip = new Set(["studio", "book-wizard", "home"]);
    const create = moduleItems("create", createSkip);
    create.push(item("cover-undo", "Cover Designer undo", () => { const d = CBB.__coverDesigner; if (d && d.undo) d.undo(); }));
    create.push(item("cover-redo", "Cover Designer redo", () => { const d = CBB.__coverDesigner; if (d && d.redo) d.redo(); }));
    const puzzleItems = PUZZLES.map(([id, label]) => item("pz-" + id, label, () => openPuzzle(id)));
    const knownPuzzle = new Set(PUZZLES.map((p) => p[0]));
    if (window.CBBP && CBBP.types) {
      Object.keys(CBBP.types).forEach((id) => {
        if (knownPuzzle.has(id)) return;
        const t = CBBP.types[id];
        puzzleItems.push(item("pz-" + id, (t && t.label) || id, () => openPuzzle(id)));
      });
    }
    puzzleItems.push(item("puzzles", "Puzzle Creator", () => open("puzzles")));
    moduleItems("puzzles").forEach((it) => {
      if (it.id === "puzzles") return;
      puzzleItems.push(it);
    });
    puzzleItems.push(item("new-code", "New random puzzles", () => {
      open("puzzles");
      setTimeout(() => { const b = document.getElementById("pz_shuffleSeed"); if (b) b.click(); }, 450);
    }));
    puzzleItems.push(item("make-pdf", "Make interior PDF", () => {
      open("puzzles");
      setTimeout(() => { const b = document.getElementById("pz_makePdf"); if (b) b.click(); }, 450);
    }));
    const listing = moduleItems("listing");
    listing.push(item("kdp-listing", "KDP listing", () => open("listing-creator")));
    listing.push(item("etsy-listing", "Etsy listing notes", () => {
      open("listing-creator");
      if (CBB.toast) CBB.toast("Listing creator builds the title, description, and keywords you can paste into KDP or Etsy.");
    }));

    const placedIds = new Set([...PLACED]);
    (CBB.listModules ? CBB.listModules() : []).forEach((m) => {
      if (placedIds.has(m.id) || m.id === "home" || m.id === "studio") return;
      create.push(item(m.id, m.label, () => open(m.id)));
    });

    return { file, startItems, research, create, puzzleItems, listing };
  }

  function menuBar(fileMenu) {
    const built = menus();
    return [
      fileMenu,
      { id: "start", label: "Start", items: () => menus().startItems },
      { id: "research", label: "Research", items: () => menus().research },
      { id: "create", label: "Create", items: () => menus().create },
      { id: "puzzles", label: "Puzzles", items: () => menus().puzzleItems },
      { id: "listing", label: "Listing", items: () => menus().listing }
    ];
  }

  function render(container) {
    css();
    document.body.classList.add("cbb-calm-home");
    const cards = [
      ["Planner Maker", "Dated daily or weekly planner.", "planner"],
      ["Puzzle book", "Sudoku, word search, mazes, and more.", "puzzles"],
      ["Colouring book", "Clean up pictures and build the interior.", "colouring"],
      ["Cover Designer", "Wrap, spine, and back cover.", "cover-designer"]
    ];
    container.innerHTML = `<div class="cbb-home">
      <p class="cbb-home-kicker">Cosy Book Builder</p>
      <h2>Start a book</h2>
      <p class="cbb-home-lead">Pick up where you left off, or open a maker from the menus above.</p>
      <div class="cbb-home-actions">
        <button type="button" class="cbb-home-primary" data-home="new">Start a new book</button>
        <button type="button" class="cbb-home-secondary" data-home="recent">Recent books</button>
      </div>
      <div class="cbb-home-cards">${cards.map((c) => `<button type="button" class="cbb-home-card" data-open="${c[2]}"><b>${c[0]}</b><span>${c[1]}</span></button>`).join("")}</div>
    </div>`;
    container.querySelector('[data-home="new"]').onclick = () => {
      const b = document.getElementById("newProj");
      if (b) b.click();
    };
    container.querySelector('[data-home="recent"]').onclick = () => { if (CBB.Recent && CBB.Recent.show) CBB.Recent.show(); };
    container.querySelectorAll("[data-open]").forEach((b) => b.onclick = () => open(b.dataset.open));
  }

  function register() {
    if (!CBB.registerModule || CBB.getModule && CBB.getModule("home")) return;
    CBB.registerModule({
      id: "home",
      section: "start",
      label: "Home",
      icon: "🏠",
      order: 0,
      render(container) { render(container); },
      destroy() { document.body.classList.remove("cbb-calm-home"); }
    });
  }

  function land() {
    css();
    document.body.classList.add("cbb-calm-nav");
    register();
    if (classic() && CBB.show) CBB.show("home");
  }

  CBB.Home = { menus: menuBar, render };

  css();
  register();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", land);
  else land();
  setTimeout(land, 400);
})();
