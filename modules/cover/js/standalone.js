/* Standalone host for the cover modules (used by modules/cover/index.html when the app shell isn't around). */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  if (CBB.registerModule) return;
  const KEY = "cbb.cover.standalone.project";
  const project = { version: 1, name: "Cover test", trimId: "6x9", paper: "white", bleed: false, sections: [], data: {} };
  try { Object.assign(project.data, (JSON.parse(localStorage.getItem(KEY)) || {}).data || {}); } catch (e) { /* ignore */ }
  const mods = [];
  let current = null, curDef = null;
  const view = () => document.getElementById("view");
  function toast(m) { const el = document.getElementById("toast"); el.textContent = m; el.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("show"), 3800); }
  const api = {
    project, KDP: null, Builder: { pageCount: () => 0 },
    moduleData(id) { return (project.data[id] = project.data[id] || {}); },
    changed() { try { localStorage.setItem(KEY, JSON.stringify({ data: project.data })); } catch (e) { /* ignore */ } },
    navigate(id) { show(id); },
    toast,
    download(blob, name) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }
  };
  function nav() {
    const n = document.getElementById("tabs"); n.innerHTML = "";
    mods.sort((a, b) => a.order - b.order).forEach(m => {
      const b = document.createElement("button"); b.type = "button"; b.textContent = (m.icon || "") + " " + m.label; b.dataset.id = m.id; b.className = m.id === current ? "on" : "";
      b.addEventListener("click", () => show(m.id)); n.appendChild(b);
    });
  }
  function show(id) {
    const m = mods.find(x => x.id === id); if (!m) return;
    if (curDef && curDef.destroy) curDef.destroy();
    current = id; curDef = m; view().innerHTML = ""; nav(); location.hash = id;
    m.render(view(), project, api);
  }
  CBB.registerModule = def => { const i = mods.findIndex(m => m.id === def.id); const rec = { order: 100, ...def }; if (i >= 0) mods[i] = rec; else mods.push(rec); nav(); if (!current && location.hash.slice(1) === rec.id) show(rec.id); else if (!current && mods.length >= 2) show(mods.some(m => m.id === location.hash.slice(1)) ? location.hash.slice(1) : "cover-calculator"); };
  window.addEventListener("hashchange", () => { const id = location.hash.slice(1); if (id && id !== current) show(id); });
})();
