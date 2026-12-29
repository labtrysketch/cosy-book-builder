/* Cosy menu bar — one small JS file, no dependencies.
   CosyMenuBar.mount({ target, menus, phoneLabel })
   menus: [{ id, label, items: [{ id, label, shortcut, run, enabled, checked, sep, note, items }] }]
   shortcut uses Mod for Ctrl on Windows/Linux and Cmd on Mac, e.g. "Mod+S", "Mod+Shift+S", "Mod+Alt+N". */
(function (root) {
  "use strict";
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || "");
  function pretty(shortcut) {
    if (!shortcut) return "";
    return String(shortcut)
      .replace(/Mod/g, isMac ? "⌘" : "Ctrl")
      .replace(/Alt/g, isMac ? "⌥" : "Alt")
      .replace(/Shift/g, isMac ? "⇧" : "Shift")
      .replace(/\+/g, isMac ? "" : "+");
  }
  function parseShortcut(shortcut) {
    if (!shortcut) return null;
    const parts = String(shortcut).split("+").map(s => s.trim()).filter(Boolean);
    const spec = { mod: false, alt: false, shift: false, key: "" };
    parts.forEach(p => {
      const k = p.toLowerCase();
      if (k === "mod" || k === "ctrl" || k === "cmd" || k === "meta") spec.mod = true;
      else if (k === "alt" || k === "option") spec.alt = true;
      else if (k === "shift") spec.shift = true;
      else spec.key = k.length === 1 ? k : k;
    });
    return spec.key ? spec : null;
  }
  function matchShortcut(spec, e) {
    if (!spec) return false;
    const mod = e.ctrlKey || e.metaKey;
    if (!!spec.mod !== !!mod) return false;
    if (!!spec.alt !== !!e.altKey) return false;
    if (!!spec.shift !== !!e.shiftKey) return false;
    const key = (e.key || "").toLowerCase();
    const code = (e.code || "").toLowerCase();
    if (spec.key.length === 1) return key === spec.key || code === "key" + spec.key;
    return key === spec.key;
  }
  function enabled(it) {
    if (!it) return false;
    if (typeof it.enabled === "function") return !!it.enabled();
    return it.enabled !== false;
  }
  function labelOf(it) {
    return typeof it.label === "function" ? it.label() : (it.label || "");
  }
  function checkedOf(it) {
    if (typeof it.checked === "function") return !!it.checked();
    return !!it.checked;
  }

  function mount(opts) {
    opts = opts || {};
    const target = typeof opts.target === "string" ? document.querySelector(opts.target) : (opts.target || document.body);
    if (!target) throw new Error("CosyMenuBar: target not found");
    const menus = Array.isArray(opts.menus) ? opts.menus : [];
    const bar = document.createElement("div");
    bar.className = "cmb";
    bar.setAttribute("role", "menubar");
    const phone = document.createElement("button");
    phone.type = "button";
    phone.className = "cmb-phone-btn";
    phone.textContent = opts.phoneLabel || "Menu ▾";
    phone.setAttribute("aria-expanded", "false");
    const row = document.createElement("div");
    row.className = "cmb-menus";
    bar.appendChild(phone);
    bar.appendChild(row);

    let openId = null;
    const drops = {};
    const tops = {};

    function closeAll() {
      openId = null;
      Object.keys(drops).forEach(id => { drops[id].hidden = true; });
      Object.keys(tops).forEach(id => tops[id].setAttribute("aria-expanded", "false"));
    }
    function openMenu(id) {
      closeAll();
      openId = id;
      const drop = drops[id];
      const top = tops[id];
      if (!drop || !top) return;
      drop.hidden = false;
      top.setAttribute("aria-expanded", "true");
      const r = top.getBoundingClientRect();
      const barR = bar.getBoundingClientRect();
      drop.style.left = Math.max(8, r.left - barR.left) + "px";
      const first = drop.querySelector(".cmb-item:not(:disabled)");
      if (first) first.classList.add("cmb-kbd");
    }
    function fillDrop(drop, items) {
      drop.innerHTML = "";
      (items || []).forEach(it => {
        if (it.sep) {
          const s = document.createElement("div");
          s.className = "cmb-sep";
          drop.appendChild(s);
          return;
        }
        if (it.note) {
          const n = document.createElement("div");
          n.className = "cmb-note";
          n.textContent = typeof it.note === "function" ? it.note() : it.note;
          drop.appendChild(n);
          return;
        }
        const b = document.createElement("button");
        b.type = "button";
        b.className = "cmb-item";
        b.setAttribute("role", "menuitem");
        b.dataset.id = it.id || "";
        const lab = document.createElement("span");
        lab.textContent = (checkedOf(it) ? "✓ " : "") + labelOf(it);
        const kb = document.createElement("kbd");
        kb.textContent = pretty(it.shortcut);
        b.appendChild(lab);
        b.appendChild(kb);
        if (!enabled(it)) b.disabled = true;
        b.addEventListener("click", ev => {
          ev.stopPropagation();
          if (!enabled(it) || typeof it.run !== "function") return;
          closeAll();
          bar.classList.remove("cmb-open");
          phone.setAttribute("aria-expanded", "false");
          try { it.run(); } catch (err) { console.error(err); }
        });
        drop.appendChild(b);
      });
    }
    function rebuild() {
      row.innerHTML = "";
      menus.forEach(menu => {
        const wrap = document.createElement("div");
        wrap.style.position = "relative";
        const top = document.createElement("button");
        top.type = "button";
        top.className = "cmb-top";
        top.textContent = menu.label;
        top.setAttribute("aria-haspopup", "true");
        top.setAttribute("aria-expanded", "false");
        top.dataset.menu = menu.id;
        const drop = document.createElement("div");
        drop.className = "cmb-drop";
        drop.hidden = true;
        drop.setAttribute("role", "menu");
        tops[menu.id] = top;
        drops[menu.id] = drop;
        top.addEventListener("click", e => {
          e.stopPropagation();
          if (openId === menu.id) closeAll();
          else { fillDrop(drop, typeof menu.items === "function" ? menu.items() : menu.items); openMenu(menu.id); }
        });
        top.addEventListener("mouseenter", () => {
          if (openId && openId !== menu.id && window.matchMedia("(min-width: 721px)").matches) {
            fillDrop(drop, typeof menu.items === "function" ? menu.items() : menu.items);
            openMenu(menu.id);
          }
        });
        wrap.appendChild(top);
        wrap.appendChild(drop);
        row.appendChild(wrap);
      });
    }
    rebuild();

    phone.addEventListener("click", e => {
      e.stopPropagation();
      const on = !bar.classList.contains("cmb-open");
      bar.classList.toggle("cmb-open", on);
      phone.setAttribute("aria-expanded", String(on));
      if (!on) closeAll();
    });
    document.addEventListener("pointerdown", e => { if (!bar.contains(e.target)) { closeAll(); bar.classList.remove("cmb-open"); phone.setAttribute("aria-expanded", "false"); } });
    document.addEventListener("keydown", e => {
      if (e.key === "Escape") { closeAll(); bar.classList.remove("cmb-open"); phone.setAttribute("aria-expanded", "false"); return; }
      if (e.key === "Alt" && !e.ctrlKey && !e.metaKey) {
        const first = row.querySelector(".cmb-top");
        if (first) first.focus();
      }
      if (!openId) return;
      const drop = drops[openId];
      if (!drop) return;
      const items = Array.from(drop.querySelectorAll(".cmb-item:not(:disabled)"));
      const i = items.findIndex(el => el.classList.contains("cmb-kbd"));
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        items.forEach(el => el.classList.remove("cmb-kbd"));
        const n = items.length;
        if (!n) return;
        const next = e.key === "ArrowDown" ? (i + 1) % n : (i - 1 + n) % n;
        items[next].classList.add("cmb-kbd");
        items[next].focus();
      } else if (e.key === "Enter" && i >= 0) {
        e.preventDefault();
        items[i].click();
      } else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        const ids = menus.map(m => m.id);
        const at = ids.indexOf(openId);
        const next = ids[(at + (e.key === "ArrowRight" ? 1 : ids.length - 1)) % ids.length];
        const menu = menus.find(m => m.id === next);
        fillDrop(drops[next], typeof menu.items === "function" ? menu.items() : menu.items);
        openMenu(next);
        tops[next].focus();
      }
    });

    const shortcuts = [];
    function collect(items) {
      (items || []).forEach(it => {
        if (it && it.shortcut && typeof it.run === "function") shortcuts.push(it);
        if (it && it.items) collect(it.items);
      });
    }
    menus.forEach(m => collect(typeof m.items === "function" ? m.items() : m.items));
    document.addEventListener("keydown", e => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const hit = shortcuts.find(it => matchShortcut(parseShortcut(it.shortcut), e) && enabled(it));
      if (!hit) return;
      e.preventDefault();
      e.stopPropagation();
      hit.run();
    }, true);

    if (opts.prepend) target.insertBefore(bar, target.firstChild);
    else target.appendChild(bar);

    return {
      el: bar,
      close: closeAll,
      refresh() { rebuild(); }
    };
  }

  root.CosyMenuBar = { mount, prettyShortcut: pretty };
})(typeof window !== "undefined" ? window : globalThis);
