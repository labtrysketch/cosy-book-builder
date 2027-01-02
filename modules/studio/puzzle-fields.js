/* Studio puzzle settings — renders every field a puzzle type defines.
   Classic Puzzle Creator remains the source of the field list; this only draws them in the blue view. */
(() => {
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function shortLabel(label) {
    const s = String(label || "");
    if (s.length <= 34) return s;
    const cut = s.split(" (")[0].trim();
    return cut || s;
  }

  function themeList(type) {
    if (type === "cwthemes") return (window.CBBP && CBBP.cwThemes) || [];
    return (window.CBBP && CBBP.themes) || [];
  }

  function fieldHtml(f, s) {
    const val = s.params ? s.params[f.key] : undefined;
    if (f.type === "select") {
      const opts = f.options || [];
      return `<label class="st-field">${esc(f.label)}<select data-fsel="${esc(f.key)}">${opts.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(val) ? " selected" : ""} title="${esc(l)}">${esc(shortLabel(l))}</option>`).join("")}</select></label>`;
    }
    if (f.type === "check") {
      return `<button type="button" class="st-choice${val ? " on" : ""}" data-fcheck="${esc(f.key)}"><i class="st-cb${val ? " on" : ""}">${val ? "✓" : ""}</i>${esc(f.label)}</button>`;
    }
    if (f.type === "themes" || f.type === "cwthemes") {
      const list = themeList(f.type);
      const ids = Array.isArray(val) ? val : [];
      return `<div class="st-lbl">${esc(f.label)}</div>
        <div class="st-themes st-themes-all">${list.map((th) => `<button type="button" class="st-theme${ids.includes(th.id) ? " on" : ""}" data-theme="${esc(th.id)}"><i class="st-cb${ids.includes(th.id) ? " on" : ""}">${ids.includes(th.id) ? "✓" : ""}</i><span>${esc((th.emoji ? th.emoji + " " : "") + th.name)}</span></button>`).join("")}</div>
        <div class="st-row st-themelinks"><button type="button" class="st-link" data-themeall="1">Select all</button><button type="button" class="st-link" data-themeall="0">Clear</button></div>`;
    }
    if (f.type === "wordlist") {
      return `<label class="st-field">${esc(f.label)}<textarea data-ftext="${esc(f.key)}" rows="4">${esc(val || "")}</textarea></label>
        <div class="st-row st-wordtools"><button type="button" class="st-btn" data-act="uploadwords">Upload a .txt or .csv</button><input type="file" id="stWordFile" accept=".txt,.csv,text/plain,text/csv" hidden><span class="st-hint" id="stWordCount"></span></div>`;
    }
    if (f.type === "textarea") {
      return `<label class="st-field">${esc(f.label)}<textarea data-ftext="${esc(f.key)}" rows="4">${esc(val || "")}</textarea></label>`;
    }
    if (f.type === "text") {
      return `<label class="st-field">${esc(f.label)}<input data-ftext="${esc(f.key)}" value="${esc(val || "")}"></label>`;
    }
    return `<label class="st-field">${esc(f.label || f.key)}<input data-ftext="${esc(f.key)}" value="${esc(val || "")}"></label>`;
  }

  function html(s) {
    const t = window.CBBP && CBBP.types && CBBP.types[s.type];
    if (!t || !Array.isArray(t.fields)) return "";
    return t.fields.map((f) => fieldHtml(f, s)).join("");
  }

  function wordCount(text) {
    if (window.CBBP && CBBP.types && CBBP.types.wordsearch && CBBP.types.wordsearch.parseWords) {
      return CBBP.types.wordsearch.parseWords(text).length;
    }
    return String(text || "").split(/[\n,;]+/).map((w) => w.trim()).filter(Boolean).length;
  }

  function refreshWordCount(main) {
    const ta = main.querySelector("[data-ftext=words]");
    const el = main.querySelector("#stWordCount");
    if (!ta || !el) return;
    const n = wordCount(ta.value);
    el.textContent = n ? (n + " word" + (n === 1 ? "" : "s")) : "";
  }

  function bind(main, hooks) {
    const set = hooks.set;
    const changed = hooks.changed;
    const persist = hooks.persist;
    const schedulePreview = hooks.schedulePreview;
    main.querySelectorAll("[data-fsel]").forEach((el) => el.onchange = () => {
      const f = CBBP.types[set().type].fields.find((x) => x.key === el.dataset.fsel);
      const opt = f && f.options.find(([v]) => String(v) === el.value);
      set().params[el.dataset.fsel] = opt ? opt[0] : el.value;
      changed(true);
    });
    main.querySelectorAll("[data-fk]").forEach((b) => b.onclick = () => {
      const f = CBBP.types[set().type].fields.find((x) => x.key === b.dataset.fk);
      const opt = f && f.options.find(([v]) => String(v) === b.dataset.fv);
      set().params[b.dataset.fk] = opt ? opt[0] : b.dataset.fv;
      changed(true);
    });
    main.querySelectorAll("[data-fcheck]").forEach((b) => b.onclick = () => {
      const k = b.dataset.fcheck;
      set().params[k] = !set().params[k];
      changed(true);
    });
    main.querySelectorAll("[data-theme]").forEach((b) => b.onclick = () => {
      const s = set();
      const ids = Array.isArray(s.params.themes) ? s.params.themes.slice() : [];
      const i = ids.indexOf(b.dataset.theme);
      if (i >= 0) ids.splice(i, 1); else ids.push(b.dataset.theme);
      s.params.themes = ids;
      changed(true);
    });
    main.querySelectorAll("[data-themeall]").forEach((b) => b.onclick = () => {
      const s = set();
      const f = CBBP.types[s.type].fields.find((x) => x.type === "themes" || x.type === "cwthemes");
      const list = themeList(f && f.type);
      s.params.themes = b.dataset.themeall === "1" ? list.map((th) => th.id) : [];
      changed(true);
    });
    main.querySelectorAll("[data-ftext]").forEach((el) => el.oninput = () => {
      set().params[el.dataset.ftext] = el.value;
      persist();
      if (el.dataset.ftext === "words") refreshWordCount(main);
      schedulePreview();
    });
    const up = main.querySelector("[data-act=uploadwords]");
    const file = main.querySelector("#stWordFile");
    if (up && file) {
      up.onclick = () => file.click();
      file.onchange = () => {
        const f = file.files && file.files[0];
        if (!f) return;
        const reader = new FileReader();
        reader.onload = () => {
          set().params.words = String(reader.result || "").replace(/^\uFEFF/, "");
          changed(true);
        };
        reader.readAsText(f);
      };
    }
    refreshWordCount(main);
  }

  window.CBBStudioFields = { html, bind };
})();
