/* Cosy Book Builder: Book progress % meter + "Continue where you left off?" prompt.
   Any module can add steps:  CBB.Progress.register({ id, label, weight, done(project) -> true | false | 0..1 })
   The meter sits in the top bar; click it for the checklist. */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  const items = [];
  let el = null;
  function register(it) { if (!it || !it.id || typeof it.done !== "function") return; const i = items.findIndex(x => x.id === it.id); if (i >= 0) items[i] = it; else items.push(it); render(); }
  function compute(p) {
    p = p || (CBB.getProject && CBB.getProject()); if (!p) return { pct: 0, rows: [] };
    let tot = 0, got = 0; const rows = items.map(it => { let v = 0; try { v = it.done(p); } catch (e) {} v = v === true ? 1 : v === false || v == null ? 0 : Math.max(0, Math.min(1, +v || 0)); const w = it.weight || 1; tot += w; got += w * v; return { id: it.id, label: it.label, v }; });
    return { pct: tot ? Math.round((got / tot) * 100) : 0, rows };
  }
  const D = p => (p && p.data) || {};
  const pz = p => D(p).puzzles || {};
  register({ id: "setup", label: "Book set up (title & trim size)", weight: 1, done: p => !!(p.name && p.name !== "Untitled book") || !!(pz(p).cfg && pz(p).cfg.title) });
  register({ id: "interior", label: "Interior pages planned (pages or puzzles)", weight: 2, done: p => (p.sections && p.sections.length > 0) || !!(pz(p).cfg && pz(p).cfg.sets && pz(p).cfg.sets.length) });
  register({ id: "graded", label: "Graded Sudoku generated (if used)", weight: 1, done: p => { const c = pz(p).cfg; if (!c || !c.sets.some(s => s.plan === "exact")) return true; return !!(pz(p).graded && Object.keys(pz(p).graded).length); } });
  register({ id: "flipbook", label: "Flip-book corner added (optional)", weight: 1, done: p => { const f = D(p).flipbook; return !!(f && f.on && f.masters && f.masters.length); } });
  register({ id: "pdf", label: "Interior PDF exported", weight: 2, done: p => !!(pz(p).cfg && pz(p).cfg.pdfStamp) || !!(D(p)["book-wizard"] && D(p)["book-wizard"].exportedInterior) });
  register({ id: "cover", label: "Cover made", weight: 2, done: p => { const c = D(p).cover; return !!(c && (c.exported || c.title || c.image)); } });
  register({ id: "listing", label: "Listing (title, keywords, description)", weight: 1, done: p => { const l = D(p).listing || D(p).wizard || {}; return !!(l.description || (l.keywords && l.keywords.length)); } });

  function render() {
    const bar = document.getElementById("chromeStats"); if (!bar) return;
    if (!el) {
      el = document.createElement("div"); el.id = "bookProgress"; el.style.cssText = "display:inline-flex;align-items:center;gap:8px;margin-left:12px;cursor:pointer;position:relative;font-size:13px;color:#2C2A7A";
      el.innerHTML = '<span>Book</span><span style="width:90px;height:8px;border-radius:6px;background:#E3E8F5;overflow:hidden;display:inline-block"><span id="bpFill" style="display:block;height:100%;width:0;background:linear-gradient(90deg,#8ED9DE,#1557C0)"></span></span><b id="bpPct">0%</b><div id="bpList" hidden style="position:absolute;top:22px;left:0;z-index:50;background:#fff;border-radius:12px;box-shadow:0 6px 24px rgba(44,42,122,.18);padding:12px 14px;min-width:280px;font-weight:400"></div>';
      el.onclick = e => { if (e.target.closest("#bpList")) return; const l = el.querySelector("#bpList"); l.hidden = !l.hidden; render(); };
      bar.insertAdjacentElement("afterend", el);
    }
    const r = compute();
    el.querySelector("#bpFill").style.width = r.pct + "%"; el.querySelector("#bpPct").textContent = r.pct + "%";
    el.querySelector("#bpList").innerHTML = "<b>Book progress " + r.pct + "%</b>" + r.rows.map(x => `<div style="margin-top:6px">${x.v >= 1 ? "✅" : x.v > 0 ? "◐" : "⬜️"} ${x.label}</div>`).join("");
  }
  setInterval(render, 1500);

  /* Continue where you left off? (the shell already reloads the autosave; this asks first) */
  function offerContinue() {
    const p = CBB.getProject && CBB.getProject(); if (!p || sessionStorage.getItem("cbb.continueAsked")) return;
    sessionStorage.setItem("cbb.continueAsked", "1");
    const d = p.data || {}, has = (p.sections && p.sections.length) || (d.puzzles && d.puzzles.cfg) || (d.flipbook && d.flipbook.masters && d.flipbook.masters.length) || (p.name && p.name !== "Untitled book"); if (!has) return;
    const when = new Date(p.updatedAt || Date.now()).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
    const b = document.createElement("div"); b.id = "continueBanner";
    b.style.cssText = "position:fixed;left:50%;top:18px;transform:translateX(-50%);z-index:999;background:#fff;border-radius:14px;box-shadow:0 8px 30px rgba(44,42,122,.25);padding:14px 18px;display:flex;gap:12px;align-items:center;font-size:14px;color:#2C2A7A";
    b.innerHTML = `<span>👋 Continue where you left off? <b></b> <span style="color:#667">(last edited ${when}, ${compute(p).pct}% done)</span></span><button type="button" id="cbContinue" style="border:0;border-radius:10px;padding:8px 14px;background:#1557C0;color:#fff;font-weight:600;cursor:pointer">Continue</button><button type="button" id="cbNew" style="border:0;border-radius:10px;padding:8px 14px;background:#EEF3FC;color:#1557C0;font-weight:600;cursor:pointer">Start a new book</button>`;
    b.querySelector("b").textContent = p.name || "Untitled book";
    document.body.appendChild(b);
    b.querySelector("#cbContinue").onclick = () => b.remove();
    b.querySelector("#cbNew").onclick = () => { b.remove(); const n = document.getElementById("newProj"); if (n) n.click(); };
  }
  CBB.Progress = { register, compute, render, items };
  setTimeout(() => { render(); offerContinue(); }, 300);
})();
