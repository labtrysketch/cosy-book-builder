/* One Save action for every book type.
   Records the book in Recent, then downloads a JSON backup.
   On iPad and iPhone, the backup is offered through the share sheet so it can go to Files. */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  if (typeof document !== "undefined" && document.head && !document.querySelector('link[href="modules/save/save.css"]')) {
    const css = document.createElement("link");
    css.rel = "stylesheet";
    css.href = "modules/save/save.css";
    document.head.appendChild(css);
  }
  const MAKERS = {
    planner: "planner",
    colouring: "colouring",
    svgpages: "svgbook",
    interior: "lined",
    "tangent-library": "tangent",
    tangent: "tangent"
  };
  const VIEW_FOR = {
    planner: "planner",
    colouring: "colouring",
    svgbook: "svgpages",
    lined: "interior",
    tangent: "tangent-library",
    puzzles: "puzzles"
  };

  function toast(msg) { if (CBB.toast) CBB.toast(msg); }
  function project() { return CBB.getProject ? CBB.getProject() : null; }
  function dataOf(p) { return (p && p.data) || {}; }

  function classicView() {
    const on = document.querySelector("#sideNav button.on");
    return (on && on.getAttribute("data-id")) || "";
  }

  function studioKind(p) {
    if (!document.body.classList.contains("cbb-studio")) return "";
    if (document.querySelector(".planner-view")) return "planner";
    if (document.querySelector(".cbc")) return "colouring";
    if (document.querySelector(".sp")) return "svgbook";
    if (document.querySelector(".tl, .tangent")) return "tangent";
    const wiz = dataOf(p)["book-wizard"];
    if (wiz && wiz.bookType) return wiz.bookType;
    return "";
  }

  function kindOf(p) {
    p = p || project();
    const saved = dataOf(p)["book-save"];
    const view = classicView();
    if (MAKERS[view]) return MAKERS[view];
    const studio = studioKind(p);
    if (studio) return studio;
    if (saved && saved.kind) return saved.kind;
    const wiz = dataOf(p)["book-wizard"];
    if (wiz && wiz.bookType) return wiz.bookType;
    if (dataOf(p).puzzles && dataOf(p).puzzles.cfg) return "puzzles";
    if (dataOf(p).planner) return "planner";
    if (dataOf(p).colouring) return "colouring";
    if (dataOf(p).svgpages) return "svgbook";
    return "book";
  }

  function puzzleCfg(p) {
    const live = window.CBBP && CBBP.ui && CBBP.ui.live && CBBP.ui.live.cfg;
    if (live && live.seed && !/\|preview/.test(live.seed)) return live;
    const cfg = dataOf(p).puzzles && dataOf(p).puzzles.cfg;
    return cfg || null;
  }

  function plannerState(p) {
    const pl = dataOf(p).planner || {};
    return {
      edition: pl.edition || "daily",
      year: pl.year || 2027,
      weekStart: pl.weekStart == null ? 1 : pl.weekStart,
      themeId: pl.themeId || "cosy-kawaii"
    };
  }

  function themeName(themeId) {
    try {
      const theme = CBB.Planner && CBB.Planner.Themes && CBB.Planner.Themes.get(themeId);
      if (theme && theme.name) return theme.name;
    } catch (e) { /* pack name is optional */ }
    if (themeId === "christmas") return "Cosy Christmas";
    if (themeId === "cosy-kawaii") return "Cosy Kawaii";
    return themeId || "Planner";
  }

  function cleanFilePart(value) {
    return String(value || "")
      .replace(/[\\/:*?"<>|]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function titleOf(p, kind) {
    p = p || project();
    kind = kind || kindOf(p);
    if (kind === "planner") {
      const pl = plannerState(p);
      return pl.year + " Planner - " + themeName(pl.themeId);
    }
    if (kind === "colouring") {
      const front = dataOf(p).colouring && dataOf(p).colouring.front;
      const named = (front && front.titleText) || (p && p.name);
      return (named && named !== "Untitled book") ? named : "Colouring book";
    }
    if (kind === "svgbook") {
      const book = dataOf(p).svgpages && dataOf(p).svgpages.book;
      const named = (book && book.titleText) || (p && p.name);
      return (named && named !== "Untitled book") ? named : "SVG artboard book";
    }
    if (kind === "lined") return (p && p.name && p.name !== "Untitled book") ? p.name : "Journal or notebook";
    if (kind === "tangent") return (p && p.name && p.name !== "Untitled book") ? p.name : "Tangent template book";
    const cfg = puzzleCfg(p);
    return (cfg && cfg.title) || (p && p.name) || "Untitled book";
  }

  function codeOf(p, kind) {
    p = p || project();
    kind = kind || kindOf(p);
    if (kind !== "puzzles") return "";
    const cfg = puzzleCfg(p);
    const seed = cfg && cfg.seed ? String(cfg.seed).split("|preview")[0] : "";
    return seed;
  }

  function filenameOf(p, kind) {
    const title = cleanFilePart(titleOf(p, kind)) || "book";
    const code = cleanFilePart(codeOf(p, kind));
    return (code ? title + " - " + code : title) + ".json";
  }

  function describe(p) {
    p = p || project();
    const kind = kindOf(p);
    const title = titleOf(p, kind);
    const code = codeOf(p, kind);
    return {
      kind,
      title,
      code,
      filename: filenameOf(p, kind),
      view: VIEW_FOR[kind] || "",
      fingerprint: fingerprint(p, kind, title, code)
    };
  }

  function fingerprint(p, kind, title, code) {
    if (kind === "planner") {
      const pl = plannerState(p);
      return ["planner", pl.year, pl.edition, pl.weekStart, pl.themeId].join("|");
    }
    if (kind === "puzzles") {
      const cfg = puzzleCfg(p) || {};
      const sets = Array.isArray(cfg.sets) ? cfg.sets.map(s => ({ type: s.type, count: s.count, plan: s.plan })) : [];
      return ["puzzles", code, cfg.trimId || (p && p.trimId) || "", title, JSON.stringify(sets)].join("|");
    }
    return [kind, title, (p && p.trimId) || "", (p && p.sections && p.sections.length) || 0].join("|");
  }

  function viewForProject(raw) {
    const p = raw && raw.data ? raw : { data: raw || {} };
    const saved = dataOf(p)["book-save"];
    if (saved && saved.kind && VIEW_FOR[saved.kind]) return VIEW_FOR[saved.kind];
    const wiz = dataOf(p)["book-wizard"];
    if (wiz && wiz.bookType && VIEW_FOR[wiz.bookType]) return VIEW_FOR[wiz.bookType];
    if (saved && saved.kind === "puzzles") return "puzzles";
    if (dataOf(p).planner && !(dataOf(p).puzzles && dataOf(p).puzzles.cfg && wiz && wiz.bookType === "puzzles")) {
      if (wiz && wiz.bookType === "planner") return "planner";
    }
    if (dataOf(p).puzzles && dataOf(p).puzzles.cfg) return "puzzles";
    return "";
  }

  function appleTouch() {
    const ua = navigator.userAgent || "";
    if (/iP(hone|ad|od)/.test(ua)) return true;
    return navigator.platform === "MacIntel" && (navigator.maxTouchPoints || 0) > 1;
  }

  function downloadBlob(blob, filename) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  function handOff(blob, filename) {
    const file = typeof File === "function" ? new File([blob], filename, { type: "application/json" }) : null;
    if (appleTouch() && file && navigator.share && navigator.canShare) {
      let can = false;
      try { can = navigator.canShare({ files: [file] }); } catch (e) { can = false; }
      if (can) {
        return navigator.share({ files: [file], title: filename }).then(() => "shared").catch((err) => {
          if (err && err.name === "AbortError") return "cancelled";
          downloadBlob(blob, filename);
          return "downloaded";
        });
      }
    }
    downloadBlob(blob, filename);
    return Promise.resolve("downloaded");
  }

  function rememberKind(p, info) {
    if (!p.data) p.data = {};
    p.data["book-save"] = { kind: info.kind, title: info.title, savedAt: Date.now() };
    const wiz = p.data["book-wizard"] || (p.data["book-wizard"] = {});
    if (info.kind && info.kind !== "book") wiz.bookType = info.kind === "svgbook" ? "svgbook" : info.kind;
    if (info.title) p.name = info.title.slice(0, 120);
  }

  function book() {
    const p = project();
    if (!p || !CBB.Project) {
      toast("This book is not ready to save yet.");
      return Promise.resolve(false);
    }
    const info = describe(p);
    rememberKind(p, info);
    CBB.Project.saveLocal(p);
    if (CBB.Recent && CBB.Recent.record) CBB.Recent.record("save");
    const blob = new Blob([CBB.Project.toJSON(p)], { type: "application/json" });
    return handOff(blob, info.filename).then((how) => {
      if (how === "cancelled") toast("Saved to Recent books. The backup was not downloaded.");
      else toast("Saved to Recent books and downloaded a backup");
      return how !== "cancelled";
    });
  }

  function button(label) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn cbb-save";
    b.textContent = label || "Save";
    b.addEventListener("click", () => { book(); });
    return b;
  }

  function place(host) {
    if (!host || host.querySelector(".cbb-save")) return;
    host.appendChild(button("Save"));
  }

  CBB.Save = { book, describe, kindOf, titleOf, codeOf, filenameOf, viewForProject, button, place };
})();
