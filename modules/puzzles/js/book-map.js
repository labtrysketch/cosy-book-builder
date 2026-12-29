/* Puzzle Creator add-on: "Book map". Regroups card 2 into subsections, in book order:
   Cover (book details & look) → Intro (How to Play) → Puzzles (graded counts, grid size, notes) → Solutions → Thank-you page.
   It only moves the existing controls, so every control keeps its own behaviour and the PDF is unchanged. */
(function () {
  const NS = window.CBBP; if (!NS || !NS.ui) return;
  const css = document.createElement("style");
  css.textContent = `.pz-mapsec{border:1px solid #DDE6F5;border-radius:12px;margin:10px 0;background:#FBFDFF}
.pz-mapsec>summary{cursor:pointer;padding:10px 14px;font-weight:700;color:#2C2A7A;list-style:none;display:flex;gap:8px;align-items:center}
.pz-mapsec>summary::-webkit-details-marker{display:none}.pz-mapsec>summary:before{content:"▸";color:#1557C0}.pz-mapsec[open]>summary:before{content:"▾"}
.pz-mapbody{padding:4px 14px 14px}.pz-mapsub{font-weight:600;color:#1557C0;margin:8px 0 4px;font-size:13px}
.pz-mapnote{font-size:13px;color:#4a5170;margin:4px 0 8px}.pz-mapnote a{color:#1557C0;cursor:pointer;text-decoration:underline}
.pz-levels{display:flex;gap:8px;flex-wrap:wrap;margin:6px 0}.pz-levels span{background:#EEF3FC;border-radius:10px;padding:4px 10px;font-size:13px}`;
  document.head.appendChild(css);
  const origMount = NS.ui.mount;
  NS.ui.mount = function (container, ctx) {
    origMount(container, ctx);
    const L = NS.ui.live; if (!L) return;
    const root = L.root, $ = (id) => root.querySelector("#pz_" + id);
    const cards = Array.from(root.querySelectorAll(".pz-left > .pz-card"));
    const card2 = cards.find((c) => /Book size/.test((c.querySelector("h2") || {}).textContent || ""));
    if (!card2 || card2.querySelector(".pz-mapsec")) return;
    const h2 = card2.querySelector("h2"); h2.innerHTML = '<span class="pz-num">2</span> Book map';
    const mk = (title, open) => { const d = document.createElement("details"); d.className = "pz-mapsec"; d.open = open !== false; d.innerHTML = `<summary>${title}</summary><div class="pz-mapbody"></div>`; card2.appendChild(d); return d.querySelector(".pz-mapbody"); };
    const grid = card2.querySelector(".pz-grid2");
    const labelOf = (id) => { const el = $(id); return el ? el.closest("label") : null; };

    /* Cover */
    const cover = mk("📕 Cover");
    const note = document.createElement("p"); note.className = "pz-mapnote";
    note.innerHTML = 'The cover is made separately. Open <a data-go="cover-designer">Cover Designer</a> or <a data-go="cover-calculator">Cover Calculator</a> when your interior is ready.';
    note.querySelectorAll("a[data-go]").forEach((a) => (a.onclick = () => { const id = a.dataset.go; if (ctx && ctx.api && ctx.api.navigate && window.CBB && CBB.getModule(id)) ctx.api.navigate(id); }));
    cover.appendChild(note);
    const sub = document.createElement("div"); sub.className = "pz-mapsub"; sub.textContent = "Book details & look"; cover.appendChild(sub);
    if (grid) cover.appendChild(grid);
    const seed = card2.querySelector(".pz-seedrow"); if (seed) cover.appendChild(seed);

    /* Intro */
    const intro = mk("📖 Intro: How to Play");
    const how = $("howToCard"); if (how) { how.classList.add("pz-mapinner"); how.style.boxShadow = "none"; how.style.padding = "0"; const hh = how.querySelector("h2"); if (hh) hh.style.display = "none"; intro.appendChild(how); }

    /* Puzzles */
    const pz = mk("🧩 Puzzles");
    const graded = $("gradedCard");
    if (graded) { graded.style.boxShadow = "none"; graded.style.padding = "0"; pz.appendChild(graded); }
    const lv = document.createElement("div"); lv.className = "pz-levels"; lv.id = "pz_levelCounts"; pz.appendChild(lv);
    const ex = $("extras"); if (ex) pz.appendChild(ex);
    const pp = labelOf("fPerPage"); if (pp) { const g = document.createElement("div"); g.className = "pz-grid2"; g.appendChild(pp); pz.appendChild(g); }
    const pn = document.createElement("p"); pn.className = "pz-mapnote"; pn.textContent = "Puzzle type, how many puzzles and difficulty are chosen in card 1, Pick your puzzles."; pz.appendChild(pn);

    /* Solutions */
    const sol = mk("✅ Solutions");
    const sg = document.createElement("div"); sg.className = "pz-grid2";
    const ans = labelOf("cAnswers"); if (ans) sg.appendChild(ans);
    const sp = labelOf("fSolPer"); if (sp) sg.appendChild(sp);
    sol.appendChild(sg);
    const sn = document.createElement("p"); sn.className = "pz-mapnote"; sn.textContent = "Answer grids follow the Print scale setting in Puzzles."; sol.appendChild(sn);

    /* Thank-you */
    const ty = mk("💌 Thank-you page", false);
    const det = card2.querySelector("details:not(.pz-mapsec)");
    if (det) { const ta = det.querySelector("textarea"); if (ta) { const lab = document.createElement("label"); lab.className = "pz-wide"; lab.textContent = "Thank-you page message "; lab.appendChild(ta); ty.appendChild(lab); } det.remove(); }

    function levels() {
      const c = L.cfg, s = c.sets[L.sel] || c.sets[0];
      if (!s) return;
      if (s.type === "sudoku" && s.plan === "exact") { const e = s.exact || {}; lv.innerHTML = `<span>Easy: <b>${e.easy == null ? 50 : e.easy}</b></span><span>Medium: <b>${e.medium == null ? 50 : e.medium}</b></span><span>Hard: <b>${e.hard == null ? 50 : e.hard}</b></span>`; }
      else {
        const specs = NS.book.planPuzzles(c).filter((x) => x.setIndex === (L.sel || 0)), cnt = {};
        specs.forEach((x) => (cnt[x.diff] = (cnt[x.diff] || 0) + 1));
        lv.innerHTML = ["easy", "medium", "hard", "expert"].filter((d) => cnt[d]).map((d) => `<span>${d[0].toUpperCase() + d.slice(1)}: <b>${cnt[d]}</b></span>`).join("") || "<span>No puzzles</span>";
      }
    }
    levels();
    const iv = setInterval(() => { if (!document.body.contains(card2)) return clearInterval(iv); levels(); }, 1500);
  };
})();
